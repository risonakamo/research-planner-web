import {
    AddAttachment as addAttachmentBinding,
    CreateItem as createItemBinding,
    GetItems as getItemsBinding,
    ImportDroppedPath as importDroppedPathBinding,
    ImportImage as importImageBinding,
    ImportImageFromURL as importImageFromURLBinding,
    NewFolderLink as newFolderLinkBinding,
    NewWebLink as newWebLinkBinding,
    OpenFolder as openFolderBinding,
    OpenWebURL as openWebURLBinding,
    RemoveAttachment as removeAttachmentBinding,
    SetCompleted as setCompletedBinding,
    UpdateItem as updateItemBinding,
} from "@/wailsjs/research-planner/internal/items/service";
import {Attachment as BackendAttachment,ResearchItem as BackendResearchItem} from "@/wailsjs/research-planner/internal/data/models";
import type {ResearchAttachment,ResearchItem} from "@/types/research";

export async function GetItems():Promise<ResearchItem[]>
{
    const backendItems:BackendResearchItem[]=await getItemsBinding();
    return backendItems.map(fromBackendItem);
}

export async function CreateItem(item:ResearchItem):Promise<ResearchItem>
{
    return fromBackendItem(await createItemBinding(toBackendItem(item)));
}

export async function UpdateItem(item:ResearchItem):Promise<ResearchItem>
{
    return fromBackendItem(await updateItemBinding(toBackendItem(item)));
}

export async function SetCompleted(itemID:string,completed:boolean):Promise<void>
{
    await setCompletedBinding(itemID,completed);
}

export async function AddAttachment(itemID:string,attachment:ResearchAttachment):Promise<ResearchAttachment>
{
    return fromBackendAttachment(await addAttachmentBinding(itemID,toBackendAttachment(attachment)));
}

export async function RemoveAttachment(itemID:string,attachmentID:string):Promise<void>
{
    await removeAttachmentBinding(itemID,attachmentID);
}

export async function NewWebLink(rawURL:string,displayText:string):Promise<ResearchAttachment>
{
    return fromBackendAttachment(await newWebLinkBinding(rawURL,displayText));
}

export async function NewFolderLink(folderPath:string,displayText:string):Promise<ResearchAttachment>
{
    return fromBackendAttachment(await newFolderLinkBinding(folderPath,displayText));
}

export async function ImportImage(fileName:string,mediaType:string,imageData:number[]):Promise<ResearchAttachment>
{
    let binary:string="";
    let offset:number=0;
    while (offset<imageData.length)
    {
        const chunk:number[]=imageData.slice(offset,offset+32768);
        binary+=String.fromCharCode(...chunk);
        offset+=chunk.length;
    }
    return fromBackendAttachment(await importImageBinding(fileName,mediaType,btoa(binary)));
}

export async function ImportImageFromURL(rawURL:string):Promise<ResearchAttachment>
{
    return fromBackendAttachment(await importImageFromURLBinding(rawURL));
}

export async function ImportDroppedPath(droppedPath:string):Promise<ResearchAttachment>
{
    return fromBackendAttachment(await importDroppedPathBinding(droppedPath));
}

export async function OpenWebURL(rawURL:string):Promise<void>
{
    await openWebURLBinding(rawURL);
}

export async function OpenFolder(folderPath:string):Promise<void>
{
    await openFolderBinding(folderPath);
}

function fromBackendAttachment(attachment:BackendAttachment):ResearchAttachment
{
    return {
        id:attachment.id,
        kind:attachment.kind as ResearchAttachment["kind"],
        path:attachment.path,
        url:attachment.url,
        folderPath:attachment.folderPath,
        displayText:attachment.displayText,
        originalName:attachment.originalName,
    };
}

function toBackendAttachment(attachment:ResearchAttachment):BackendAttachment
{
    return new BackendAttachment({
        id:attachment.id,
        kind:attachment.kind,
        path:attachment.path,
        url:attachment.url,
        folderPath:attachment.folderPath,
        displayText:attachment.displayText,
        originalName:attachment.originalName,
    });
}

function fromBackendItem(item:BackendResearchItem):ResearchItem
{
    return {
        id:item.id,
        name:item.name,
        description:item.description,
        createdAt:item.createdAt,
        updatedAt:item.updatedAt,
        completed:item.completed,
        attachments:item.attachments.map(fromBackendAttachment),
    };
}

function toBackendItem(item:ResearchItem):BackendResearchItem
{
    return new BackendResearchItem({
        id:item.id,
        name:item.name,
        description:item.description,
        createdAt:item.createdAt,
        updatedAt:item.updatedAt,
        completed:item.completed,
        attachments:item.attachments.map(toBackendAttachment),
    });
}
