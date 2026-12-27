export type AttachmentKind="image"|"web"|"folder";

export interface ResearchAttachment
{
    id:string;
    kind:AttachmentKind;
    path?:string;
    url?:string;
    folderPath?:string;
    displayText?:string;
    originalName?:string;
}

export interface ResearchItem
{
    id:string;
    name:string;
    description:string;
    createdAt:string;
    updatedAt:string;
    completed:boolean;
    attachments:ResearchAttachment[];
}

export interface DroppedFilesEvent
{
    files:string[];
    target:string;
}

export interface ItemCardState extends ResearchItem
{
    thumbnailId:string;
}
