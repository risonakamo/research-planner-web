<script lang="ts">
    import {onMount} from "svelte";
    import {Events} from "@wailsio/runtime";
    import ImageLightbox from "@/components/image-lightbox/image-lightbox.svelte";
    import {AddAttachment,CreateItem,GetItems,ImportDroppedPath,ImportImage,ImportImageFromURL,NewFolderLink,NewWebLink,OpenFolder,OpenWebURL,SetCompleted,UpdateItem} from "@/lib/research-api";
    import type {DroppedFilesEvent,ItemCardState,ResearchAttachment,ResearchItem} from "@/types/research";
    import {formatResearchDate} from "@/utils/date-format";

    const draftID:string="new-item-draft";

    let items:ItemCardState[]=$state([]);
    let draft:ResearchItem|null=$state(null);
    let editingID:string|null=$state(null);
    let expandedID:string|null=$state(null);
    let activeID:string|null=$state(null);
    let showCompleted:boolean=$state(false);
    let sortMode:"date-asc"|"date-desc"|"random"=$state("date-desc");
    let randomOrder:string[]=$state([]);
    let selectedImageByItem:Record<string,string>=$state({});
    let lightboxItemID:string|null=$state(null);
    let lightboxImageID:string|null=$state(null);
    let linkURL:string=$state("");
    let linkText:string=$state("");
    let folderPath:string=$state("");
    let folderText:string=$state("");
    let statusMessage:string=$state("");
    let clipboardImageError:string=$state("");
    let isSaving:boolean=$state(false);

    let visibleItems:ItemCardState[]=$derived.by(()=>{
        const result:ItemCardState[]=[];
        if (draft!==null&&draft.id===draftID)
        {
            result.push({...draft,thumbnailId:chooseImageID(draft.attachments)});
        }
        const orderedItems:ItemCardState[]=items.slice();
        if (sortMode==="random")
        {
            const orderByID:Map<string,number>=new Map(randomOrder.map((id:string,index:number):[string,number]=>[id,index]));
            orderedItems.sort((left:ItemCardState,right:ItemCardState):number=>(orderByID.get(left.id)??Number.MAX_SAFE_INTEGER)-(orderByID.get(right.id)??Number.MAX_SAFE_INTEGER));
        }
        else
        {
            const direction:number=sortMode==="date-asc"?1:-1;
            orderedItems.sort((left:ItemCardState,right:ItemCardState):number=>direction*(Date.parse(left.createdAt)-Date.parse(right.createdAt)));
        }
        for (const item of orderedItems)
        {
            let itemToShow:ItemCardState=item;
            if (draft!==null&&draft.id===item.id)
            {
                itemToShow={...draft,thumbnailId:item.thumbnailId};
            }
            if (showCompleted || !itemToShow.completed)
            {
                result.push(itemToShow);
            }
        }
        return result;
    });

    onMount(()=>{
        void reloadItems();
        const unsubscribe:(()=>void)|undefined=Events.On("research:files-dropped",onSystemFilesDropped);
        return ()=>unsubscribe?.();
    });

    async function reloadItems():Promise<void>
    {
        try
        {
            const loadedItems:ResearchItem[]=await GetItems();
            items=loadedItems
                .slice()
                .sort((left:ResearchItem,right:ResearchItem):number=>Date.parse(right.createdAt)-Date.parse(left.createdAt))
                .map((item:ResearchItem):ItemCardState=>{
                    const currentThumbnailID:string=items.find((currentItem:ItemCardState):boolean=>currentItem.id===item.id)?.thumbnailId??"";
                    const keepCurrentThumbnail:boolean=currentThumbnailID!==""&&item.attachments.some((attachment:ResearchAttachment):boolean=>attachment.id===currentThumbnailID&&attachment.kind==="image");
                    return {...item,thumbnailId:keepCurrentThumbnail?currentThumbnailID:chooseImageID(item.attachments)};
                });
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function chooseImageID(attachments:ResearchAttachment[]):string
    {
        const imageAttachments:ResearchAttachment[]=attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind==="image");
        if (imageAttachments.length===0)
        {
            return "";
        }
        const randomIndex:number=Math.floor(Math.random()*imageAttachments.length);
        return imageAttachments[randomIndex].id;
    }

    function shuffleItems():void
    {
        const shuffledIDs:string[]=items.map((item:ItemCardState):string=>item.id);
        for (let index:number=shuffledIDs.length-1;index>0;index--)
        {
            const swapIndex:number=Math.floor(Math.random()*(index+1));
            [shuffledIDs[index],shuffledIDs[swapIndex]]=[shuffledIDs[swapIndex],shuffledIDs[index]];
        }
        randomOrder=shuffledIDs;
        sortMode="random";
    }

    function toggleDateSort():void
    {
        sortMode=sortMode==="date-desc"?"date-asc":"date-desc";
    }

    function shuffleThumbnails():void
    {
        items=items.map((item:ItemCardState):ItemCardState=>({...item,thumbnailId:chooseImageID(item.attachments)}));
    }

    function toggleShowCompleted():void
    {
        if (showCompleted&&expandedID!==null)
        {
            const expandedItem:ResearchItem|undefined=draft?.id===expandedID?draft:items.find((item:ItemCardState):boolean=>item.id===expandedID);
            if (expandedItem?.completed)
            {
                expandedID=null;
            }
        }
        showCompleted=!showCompleted;
    }

    let completedItemCount:number=$derived(items.filter((item:ItemCardState):boolean=>item.completed).length);

    function createDraft():void
    {
        if (editingID!==null)
        {
            return;
        }
        draft={
            id:draftID,
            name:"",
            description:"",
            createdAt:new Date().toISOString(),
            updatedAt:new Date().toISOString(),
            completed:false,
            attachments:[],
        };
        clipboardImageError="";
        editingID=draftID;
        expandedID=draftID;
        activeID=draftID;
    }

    function beginEdit(item:ItemCardState):void
    {
        draft={
            id:item.id,
            name:item.name,
            description:item.description,
            createdAt:item.createdAt,
            updatedAt:item.updatedAt,
            completed:item.completed,
            attachments:item.attachments.map((attachment:ResearchAttachment):ResearchAttachment=>({...attachment})),
        };
        clipboardImageError="";
        editingID=item.id;
        expandedID=item.id;
        activeID=item.id;
    }

    function cancelEdit():void
    {
        draft=null;
        editingID=null;
        clipboardImageError="";
        statusMessage="";
    }

    async function pasteImageFromClipboard():Promise<void>
    {
        clipboardImageError="";
        if (draft===null||editingID===null)
        {
            clipboardImageError="Open an item for editing first.";
            return;
        }
        if (navigator.clipboard?.read===undefined)
        {
            clipboardImageError="Clipboard image access is unavailable.";
            return;
        }
        try
        {
            const clipboardItems:ClipboardItems=await navigator.clipboard.read();
            let imageBlob:Blob|null=null;
            for (const clipboardItem of clipboardItems)
            {
                const imageType:string|undefined=clipboardItem.types.find((type:string):boolean=>type.startsWith("image/"));
                if (imageType!==undefined)
                {
                    imageBlob=await clipboardItem.getType(imageType);
                    break;
                }
            }
            if (imageBlob===null)
            {
                clipboardImageError="Clipboard does not contain an image.";
                return;
            }
            const imageData:number[]=Array.from(new Uint8Array(await imageBlob.arrayBuffer()));
            const extension:string=imageBlob.type.split("/")[1]?.replace("+xml","")??"png";
            const attachment:ResearchAttachment=await ImportImage(`clipboard-image.${extension}`,imageBlob.type,imageData);
            await attachToItem(editingID,attachment);
            clipboardImageError="";
        }
        catch (error:unknown)
        {
            clipboardImageError=error instanceof Error?error.message:"Could not read an image from the clipboard.";
        }
    }

    async function saveItem():Promise<void>
    {
        if (draft===null || isSaving)
        {
            return;
        }
        if (draft.name.trim()==="")
        {
            statusMessage="Give this item a name before saving.";
            return;
        }
        isSaving=true;
        try
        {
            let savedItem:ResearchItem;
            const creatingItem:boolean=editingID===draftID;
            if (creatingItem)
            {
                savedItem=await CreateItem(draft);
            }
            else
            {
                savedItem=await UpdateItem(draft);
            }
            draft=null;
            editingID=null;
            expandedID=creatingItem?null:savedItem.id;
            statusMessage="";
            await reloadItems();
        }
        catch (error:unknown)
        {
            reportError(error);
        }
        finally
        {
            isSaving=false;
        }
    }

    function toggleExpanded(itemID:string):void
    {
        activeID=itemID;
        expandedID=expandedID===itemID?null:itemID;
    }

    async function toggleCompleted(item:ItemCardState,collapseExpanded:boolean=false):Promise<void>
    {
        try
        {
            await SetCompleted(item.id,!item.completed);
            if (collapseExpanded&&expandedID===item.id)
            {
                expandedID=null;
            }
            await reloadItems();
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function currentImageID(item:ResearchItem):string
    {
        const imageAttachments:ResearchAttachment[]=item.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind==="image");
        const selectedID:string=selectedImageByItem[item.id]??"";
        if (imageAttachments.some((attachment:ResearchAttachment):boolean=>attachment.id===selectedID))
        {
            return selectedID;
        }
        return imageAttachments[0]?.id??"";
    }

    function imageSource(attachmentID:string):string
    {
        return `/research-images/${encodeURIComponent(attachmentID)}`;
    }

    function openLightbox(itemID:string,imageID:string):void
    {
        lightboxItemID=itemID;
        lightboxImageID=imageID;
    }

    function closeLightbox():void
    {
        lightboxItemID=null;
        lightboxImageID=null;
    }

    function moveLightbox(direction:number):void
    {
        if (lightboxItemID===null || lightboxImageID===null)
        {
            return;
        }
        const item:ResearchItem|undefined=draft?.id===lightboxItemID?draft:items.find((candidate:ResearchItem):boolean=>candidate.id===lightboxItemID);
        if (item===undefined)
        {
            return;
        }
        const imageAttachments:ResearchAttachment[]=item.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind==="image");
        if (imageAttachments.length<2)
        {
            return;
        }
        const currentIndex:number=imageAttachments.findIndex((attachment:ResearchAttachment):boolean=>attachment.id===lightboxImageID);
        const nextIndex:number=(currentIndex+direction+imageAttachments.length)%imageAttachments.length;
        lightboxImageID=imageAttachments[nextIndex].id;
        selectedImageByItem[item.id]=lightboxImageID;
    }

    function onWindowKeydown(event:KeyboardEvent):void
    {
        if (lightboxItemID!==null)
        {
            if (event.key==="Escape")
            {
                closeLightbox();
            }
            else if (event.key==="ArrowRight")
            {
                event.preventDefault();
                moveLightbox(1);
            }
            else if (event.key==="ArrowLeft")
            {
                event.preventDefault();
                moveLightbox(-1);
            }
            else if (event.key.toLowerCase()==="d")
            {
                event.preventDefault();
                moveLightbox(1);
            }
            else if (event.key.toLowerCase()==="a")
            {
                event.preventDefault();
                moveLightbox(-1);
            }
        }
    }

    async function addWebLink():Promise<void>
    {
        if (draft===null || linkURL.trim()==="")
        {
            return;
        }
        try
        {
            const attachment:ResearchAttachment=await NewWebLink(linkURL,linkText);
            draft.attachments.push(attachment);
            linkURL="";
            linkText="";
            statusMessage="";
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    async function addFolderLink():Promise<void>
    {
        if (draft===null || folderPath.trim()==="")
        {
            return;
        }
        try
        {
            const attachment:ResearchAttachment=await NewFolderLink(folderPath,folderText);
            draft.attachments.push(attachment);
            folderPath="";
            folderText="";
            statusMessage="";
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function removeAttachment(itemID:string,attachmentID:string):void
    {
        if (draft===null || editingID!==itemID)
        {
            return;
        }
        draft.attachments=draft.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.id!==attachmentID);
    }

    async function attachToItem(itemID:string,attachment:ResearchAttachment):Promise<void>
    {
        if (editingID===itemID && draft!==null)
        {
            draft.attachments.push(attachment);
            statusMessage="";
            return;
        }
        if (itemID===draftID && draft!==null)
        {
            draft.attachments.push(attachment);
            return;
        }
        try
        {
            await AddAttachment(itemID,attachment);
            await reloadItems();
            statusMessage="Added attachment.";
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    async function importBrowserFile(file:File,itemID:string):Promise<void>
    {
        try
        {
            const fileBytes:ArrayBuffer=await file.arrayBuffer();
            const imageData:number[]=Array.from(new Uint8Array(fileBytes));
            const attachment:ResearchAttachment=await ImportImage(file.name,file.type,imageData);
            await attachToItem(itemID,attachment);
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    async function handleBrowserDrop(event:DragEvent,itemID:string):Promise<void>
    {
        const transfer:DataTransfer|null=event.dataTransfer;
        if (transfer===null || transfer.types.includes("Files"))
        {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const html:string=transfer.getData("text/html");
        let droppedImageURL:string="";
        if (html!=="")
        {
            const parsedHTML:Document=new DOMParser().parseFromString(html,"text/html");
            droppedImageURL=parsedHTML.querySelector("img")?.src??"";
        }
        if (droppedImageURL!=="")
        {
            await importOnlineImage(droppedImageURL,itemID);
            return;
        }

        const droppedURL:string=(transfer.getData("text/uri-list").split("\n").find((line:string):boolean=>line.trim()!==""&&!line.trim().startsWith("#"))??transfer.getData("text/plain")).trim();
        if (droppedURL==="")
        {
            return;
        }
        if (looksLikeImageURL(droppedURL))
        {
            await importOnlineImage(droppedURL,itemID);
            return;
        }
        try
        {
            const attachment:ResearchAttachment=await NewWebLink(droppedURL,"");
            await attachToItem(itemID,attachment);
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function looksLikeImageURL(rawURL:string):boolean
    {
        try
        {
            const parsedURL:URL=new URL(rawURL);
            return /\.(png|jpe?g|gif|webp)$/i.test(parsedURL.pathname);
        }
        catch
        {
            return false;
        }
    }

    async function importOnlineImage(imageURL:string,itemID:string):Promise<void>
    {
        try
        {
            const attachment:ResearchAttachment=await ImportImageFromURL(imageURL);
            await attachToItem(itemID,attachment);
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function onSystemFilesDropped(eventData:{data:DroppedFilesEvent}):void
    {
        const dropData:DroppedFilesEvent=eventData.data;
        const itemID:string=dropData.target.startsWith("drop-item-")?dropData.target.slice("drop-item-".length):"";
        if (itemID==="")
        {
            return;
        }
        for (const droppedPath of dropData.files)
        {
            void importDroppedPath(droppedPath,itemID);
        }
    }

    async function importDroppedPath(droppedPath:string,itemID:string):Promise<void>
    {
        try
        {
            const attachment:ResearchAttachment=await ImportDroppedPath(droppedPath);
            await attachToItem(itemID,attachment);
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    async function onPaste(event:ClipboardEvent):Promise<void>
    {
        const clipboardItems:DataTransferItemList|null=event.clipboardData?.items??null;
        if (clipboardItems===null)
        {
            return;
        }
        let imageFile:File|null=null;
        for (let index:number=0;index<clipboardItems.length;index+=1)
        {
            const candidate:DataTransferItem=clipboardItems[index];
            if (candidate.kind==="file"&&candidate.type.startsWith("image/"))
            {
                imageFile=candidate.getAsFile();
                break;
            }
        }
        if (imageFile===null)
        {
            return;
        }
        const itemID:string=editingID??activeID??"";
        if (itemID==="")
        {
            return;
        }
        event.preventDefault();
        await importBrowserFile(imageFile,itemID);
    }

    function attachmentLabel(attachment:ResearchAttachment):string
    {
        if (attachment.displayText!==undefined&&attachment.displayText.trim()!=="")
        {
            return attachment.displayText;
        }
        if (attachment.kind==="web")
        {
            return attachment.url??"";
        }
        if (attachment.kind==="folder")
        {
            return attachment.folderPath??"";
        }
        return attachment.originalName??"Image";
    }

    async function openAttachment(attachment:ResearchAttachment):Promise<void>
    {
        try
        {
            if (attachment.kind==="web")
            {
                await OpenWebURL(attachment.url??"");
            }
            else if (attachment.kind==="folder")
            {
                await OpenFolder(attachment.folderPath??"");
            }
        }
        catch (error:unknown)
        {
            reportError(error);
        }
    }

    function reportError(error:unknown):void
    {
        statusMessage=error instanceof Error?error.message:String(error);
    }
</script>

<svelte:head>
    <title>Research Planner</title>
</svelte:head>

<svelte:window onkeydown={onWindowKeydown} onpaste={onPaste}/>

<main class="page-shell">
    <header class="page-header">
        <button class="new-item-button" type="button" onclick={createDraft} disabled={editingID!==null}>
            <span aria-hidden="true">+</span> New item
        </button>
    </header>

    <section class="item-list" aria-label="Research items">
        {#if visibleItems.length===0&&editingID===null}
            <div class="empty-state">
                <span class="empty-glyph" aria-hidden="true">✳</span>
                {#if items.length===0}
                    <h2>Your shelf is clear</h2>
                    <p>Save a question, a useful link, or an image to come back to later.</p>
                {:else}
                    <h2>All active items are complete</h2>
                    <p>Turn on “Show completed” to see them in your list.</p>
                {/if}
            </div>
        {/if}

        {#each visibleItems as item (item.id)}
            {@const isDraft=item.id===draftID}
            {@const isEditing=editingID===item.id&&draft!==null}
            {@const itemData=isEditing&&draft!==null?draft:item}
            {@const imageAttachments=itemData.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind==="image")}
            {@const linkAttachments=itemData.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind!=="image")}
            {@const thumbnailID=isDraft?currentImageID(itemData):item.thumbnailId}
            {@const isExpanded=expandedID===item.id||isEditing}
            <article
                class:completed={itemData.completed}
                class:expanded={isExpanded}
                class:editing={isEditing}
                class="item-card"
                id={`drop-item-${item.id}`}
                tabindex="0"
                aria-expanded={isExpanded}
                data-file-drop-target
                ondragover={(event:DragEvent)=>{if (!event.dataTransfer?.types.includes("Files")) event.preventDefault();}}
                ondrop={(event:DragEvent)=>handleBrowserDrop(event,item.id)}
                onclick={()=>{if (!isEditing) toggleExpanded(item.id);}}
                onkeydown={(event:KeyboardEvent)=>{if (event.target===event.currentTarget&&(event.key==="Enter"||event.key===" ")){event.preventDefault();if (!isEditing)toggleExpanded(item.id);}}}
                onfocusin={()=>activeID=item.id}
            >
                <div class="item-summary">
                    <div class="summary-actions">
                        {#if showCompleted}
                            <button
                                class="complete-button"
                                class:checked={itemData.completed}
                                type="button"
                                aria-label={itemData.completed?"Mark incomplete":"Mark complete"}
                                title={itemData.completed?"Mark incomplete":"Mark complete"}
                                disabled={isDraft||isEditing}
                                onclick={(event:MouseEvent)=>{event.stopPropagation();if (!isDraft) void toggleCompleted(itemData as ItemCardState);}}
                            >
                                {#if itemData.completed}<span aria-hidden="true">✓</span>{/if}
                            </button>
                        {/if}
                        {#if thumbnailID!==""}
                            <button
                                class="thumbnail-button"
                                type="button"
                                aria-label="View thumbnail"
                                onclick={(event:MouseEvent)=>{event.stopPropagation();openLightbox(item.id,thumbnailID);}}
                                oncontextmenu={(event:MouseEvent)=>{event.preventDefault();event.stopPropagation();selectedImageByItem[item.id]=thumbnailID;openLightbox(item.id,thumbnailID);}}
                            >
                                <img src={imageSource(thumbnailID)} alt="" />
                            </button>
                        {:else}
                            <div class="thumbnail-placeholder" aria-hidden="true"><span>✳</span></div>
                        {/if}
                    </div>
                    <div class="item-copy">
                        {#if isEditing&&draft!==null}
                            <label class="field-label" for={`name-${item.id}`}>Name</label>
                            <input id={`name-${item.id}`} class="name-input" bind:value={draft.name} placeholder="name" onkeydown={(event:KeyboardEvent)=>{if (event.key==="Enter"){event.preventDefault();void saveItem();}}} />
                            <label class="field-label" for={`description-${item.id}`}>Description</label>
                            <textarea id={`description-${item.id}`} class="description-input" bind:value={draft.description} placeholder="description" rows="3"></textarea>
                        {:else}
                            <h2 class="item-name">{itemData.name}</h2>
                            <p class="item-date">{formatResearchDate(itemData.createdAt)}</p>
                            {#if itemData.description.trim()!==""}
                                <p class="item-description">{itemData.description}</p>
                            {/if}
                        {/if}
                        <div class="summary-meta">
                            {#if itemData.attachments.some((attachment:ResearchAttachment):boolean=>attachment.kind!=="image")}
                                <span class="attachment-hint"><span aria-hidden="true">↗</span> Links and folders</span>
                            {/if}
                            {#if imageAttachments.length>0}
                                <span class="attachment-count">{imageAttachments.length} {imageAttachments.length===1?"image":"images"}</span>
                            {/if}
                        </div>
                    </div>
                    <div class="summary-edit-slot">
                        <div class="summary-control-stack">
                            <button class="edit-item-button" class:visible={isExpanded&&!isEditing} type="button" aria-hidden={!isExpanded||isEditing} disabled={!isExpanded||isEditing} tabindex={isExpanded&&!isEditing?0:-1} onclick={(event:MouseEvent)=>{event.stopPropagation();beginEdit(item);}}>Edit item</button>
                            <button class="mark-complete-button" class:visible={isExpanded&&!isEditing&&!showCompleted} type="button" aria-label="Mark complete" title="Mark complete" aria-hidden={!isExpanded||isEditing||showCompleted} disabled={!isExpanded||isEditing||showCompleted||isDraft} tabindex={isExpanded&&!isEditing&&!showCompleted?0:-1} onclick={(event:MouseEvent)=>{event.stopPropagation();if (!isDraft) void toggleCompleted(itemData as ItemCardState,true);}}>✓</button>
                        </div>
                    </div>

                </div>

                {#if isExpanded}
                    <div class="expanded-content" onclick={(event:MouseEvent)=>event.stopPropagation()}>
                        {#if linkAttachments.length>0}
                            <div class="attachment-list" aria-label="Attachments">
                                {#each linkAttachments as attachment (attachment.id)}
                                    <div class="attachment-row">
                                        <span class="attachment-icon" aria-hidden="true">{attachment.kind==="web"?"↗":"▣"}</span>
                                        {#if isEditing}
                                            <div class="attachment-fields">
                                                <span class="attachment-kind">{attachment.kind==="web"?"WEB LINK":"FOLDER"}</span>
                                                {#if attachment.kind==="web"}
                                                    <input class="attachment-edit-value" aria-label="Web link URL" bind:value={attachment.url} />
                                                {:else}
                                                    <input class="attachment-edit-value" aria-label="Folder path" bind:value={attachment.folderPath} />
                                                {/if}
                                                <input class="attachment-edit-display" aria-label="Attachment display text (optional)" bind:value={attachment.displayText} placeholder="Display text (optional)" />
                                            </div>
                                        {:else}
                                            <button class="attachment-link" type="button" title={attachmentLabel(attachment)} onclick={()=>void openAttachment(attachment)}>
                                                <span class="attachment-kind">{attachment.kind==="web"?"WEB LINK":"FOLDER"}</span>
                                                <span class="attachment-label">{attachmentLabel(attachment)}</span>
                                            </button>
                                        {/if}
                                        {#if isEditing}
                                            <button class="remove-attachment" type="button" aria-label={`Remove ${attachmentLabel(attachment)}`} onclick={()=>removeAttachment(item.id,attachment.id)}>×</button>
                                        {/if}
                                    </div>
                                {/each}
                            </div>
                        {:else if itemData.attachments.length===0&&!isEditing}
                            <p class="no-attachments">No links, folders, or images attached yet.</p>
                        {/if}

                        {#if imageAttachments.length>0}
                            <div class="image-gallery" aria-label="Attached images">
                                {#each imageAttachments as imageAttachment (imageAttachment.id)}
                                    <div class="image-gallery-item">
                                        <button
                                            class="image-tile"
                                            class:selected={selectedImageByItem[item.id]===imageAttachment.id}
                                            type="button"
                                            aria-label={`View ${imageAttachment.originalName??"attached image"}`}
                                            onclick={()=>{selectedImageByItem[item.id]=imageAttachment.id;openLightbox(item.id,imageAttachment.id);}}
                                            oncontextmenu={(event:MouseEvent)=>{event.preventDefault();event.stopPropagation();selectedImageByItem[item.id]=imageAttachment.id;openLightbox(item.id,imageAttachment.id);}}
                                        >
                                            <img src={imageSource(imageAttachment.id)} alt="" />
                                        </button>
                                        {#if isEditing}
                                            <button class="image-remove" type="button" aria-label={`Remove ${attachmentLabel(imageAttachment)}`} onclick={()=>removeAttachment(item.id,imageAttachment.id)}>×</button>
                                        {/if}
                                    </div>
                                {/each}
                            </div>
                        {/if}

                        {#if isEditing&&draft!==null}
                            <div class="attachment-editor">
                                <div class="attachment-form-row">
                                    <div class="form-heading">Add a web link</div>
                                    <input aria-label="Web URL" type="url" bind:value={linkURL} placeholder="https://…" />
                                    <input aria-label="Link display text (optional)" bind:value={linkText} placeholder="Display text (optional)" />
                                    <button class="small-action" type="button" onclick={addWebLink}>Add link</button>
                                </div>
                                <div class="attachment-form-row">
                                    <div class="form-heading">Add a folder shortcut</div>
                                    <input aria-label="Absolute folder path" bind:value={folderPath} placeholder="C:\\Users\\…" />
                                    <input aria-label="Folder display text (optional)" bind:value={folderText} placeholder="Display text (optional)" />
                                    <button class="small-action" type="button" onclick={addFolderLink}>Add folder</button>
                                </div>
                                <p class="drop-note">You can also drop files, images, or folders onto this item.</p>
                            </div>
                        {/if}

                        {#if isEditing&&draft!==null}
                            <div class="clipboard-image-row">
                                <button class="small-action clipboard-image-button" type="button" onclick={()=>void pasteImageFromClipboard()}>Paste image from clipboard</button>
                                {#if clipboardImageError!==""}
                                    <span class="clipboard-image-error" role="alert">{clipboardImageError}</span>
                                {/if}
                            </div>
                        {/if}

                        {#if isEditing&&draft!==null}
                            <div class="edit-footer">
                                <div class="inline-message" role="status">{statusMessage}</div>
                                <div class="edit-actions">
                                    <button class="cancel-button" type="button" onclick={cancelEdit}>Cancel</button>
                                    <button class="save-button" type="button" onclick={()=>void saveItem()} disabled={isSaving}>{isSaving?"Saving…":"Save item"}</button>
                                </div>
                            </div>
                        {:else}
                            <button class="collapse-button" type="button" aria-label="Collapse item" onclick={()=>expandedID=null}><span aria-hidden="true">⌃</span></button>
                        {/if}
                    </div>
                {/if}
            </article>
        {/each}
    </section>

    <footer class="status-bar" aria-label="Item list controls">
        <div class="status-bar-counts">
            <span>{items.length} {items.length===1?"item":"items"}</span>
            <span>{completedItemCount} completed</span>
        </div>
        <div class="status-bar-controls">
            <button class="status-bar-button completed-status-button" type="button" aria-pressed={showCompleted} disabled={editingID!==null} onclick={toggleShowCompleted}>show complete: {showCompleted?"yes":"no"}</button>
            <button class="status-bar-button" type="button" disabled={editingID!==null||items.length<2} onclick={shuffleItems}>shuffle items</button>
            <button class="status-bar-button" type="button" disabled={editingID!==null||items.length<2} onclick={toggleDateSort}>sort mode: {sortMode==="random"?"random":sortMode==="date-asc"?"date ↑":"date ↓"}</button>
            <button class="status-bar-button" type="button" disabled={editingID!==null||items.filter((item:ItemCardState):boolean=>item.attachments.some((attachment:ResearchAttachment):boolean=>attachment.kind==="image")).length===0} onclick={shuffleThumbnails}>shuffle thumbnails</button>
        </div>
    </footer>
</main>

{#if lightboxItemID!==null&&lightboxImageID!==null}
    {@const lightboxItem=draft?.id===lightboxItemID?draft:items.find((candidate:ResearchItem):boolean=>candidate.id===lightboxItemID)}
    {@const lightboxImages=lightboxItem?.attachments.filter((attachment:ResearchAttachment):boolean=>attachment.kind==="image")??[]}
    {@const lightboxIndex=lightboxImages.findIndex((attachment:ResearchAttachment):boolean=>attachment.id===lightboxImageID)}
    <ImageLightbox imageURL={imageSource(lightboxImageID)} counter={`${lightboxIndex+1}/${lightboxImages.length}`} onClose={closeLightbox} onWheel={(direction:number)=>moveLightbox(direction)} onMove={(direction:number)=>moveLightbox(direction)} />
{/if}

{#if statusMessage!==""&&editingID===null}
    <div class="status-toast" role="status">{statusMessage}</div>
{/if}

<style lang="sass">
    @use "./main.sass"
</style>
