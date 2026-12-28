export function formatResearchDate(value:string):string
{
    const date:Date=new Date(value);
    const dateText:string=new Intl.DateTimeFormat(undefined,{year:"numeric",month:"short",day:"numeric"}).format(date);
    const timeText:string=[date.getHours(),date.getMinutes(),date.getSeconds()].map((part:number):string=>String(part).padStart(2,"0")).join(":");
    return `${dateText} ${timeText}`;
}
