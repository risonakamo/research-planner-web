<script lang="ts">
    interface Props
    {
        imageURL:string;
        counter:string;
        onClose:()=>void;
        onWheel:(direction:number)=>void;
        onMove:(direction:number)=>void;
    }

    let {imageURL,counter,onClose,onWheel,onMove}:Props=$props();
</script>

<div class="lightbox" role="dialog" aria-modal="true" aria-label="Attached image viewer" onwheel={(event:WheelEvent)=>{event.preventDefault();onWheel(event.deltaY>0?1:-1);}} oncontextmenu={(event:MouseEvent)=>{event.preventDefault();if (event.target===event.currentTarget) onClose();else onMove(-1);}} onclick={(event:MouseEvent)=>{if (event.target===event.currentTarget) onClose();else if (event.target instanceof HTMLImageElement) onMove(1);}}>
    <button class="lightbox-close" type="button" aria-label="Close image viewer" autofocus onclick={onClose}>×</button>
    <img src={imageURL} alt="Attached research image" />
    <div class="lightbox-caption">A / D or scroll to move · {counter}</div>
</div>

<style lang="sass">
    @use "./image-lightbox.sass"
</style>
