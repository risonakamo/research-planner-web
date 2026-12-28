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
    let helpOpen:boolean=$state(false);
</script>

<div class="lightbox" role="dialog" aria-modal="true" aria-label="Attached image viewer" onwheel={(event:WheelEvent)=>{event.preventDefault();onWheel(event.deltaY>0?1:-1);}} oncontextmenu={(event:MouseEvent)=>{event.preventDefault();if (event.target===event.currentTarget) onClose();else if (event.target instanceof HTMLImageElement) onMove(-1);}} onclick={(event:MouseEvent)=>{if (event.target===event.currentTarget) onClose();else if (event.target instanceof HTMLImageElement) onMove(1);}}>
    <button class="lightbox-action-button lightbox-close" type="button" aria-label="Close image viewer" autofocus onclick={onClose}>×</button>
    <img src={imageURL} alt="Attached research image" />
    <div class="lightbox-counter" aria-live="polite">{counter}</div>
    {#if helpOpen}
        <section class="lightbox-help-panel" aria-label="Image viewer controls" onwheel={(event:WheelEvent)=>event.stopPropagation()}>
            <h2>Image controls</h2>
            <ul>
                <li><kbd>A</kbd> or scroll up: previous image</li>
                <li><kbd>D</kbd> or scroll down: next image</li>
                <li>Click image: next image</li>
                <li>Right-click image: previous image</li>
                <li>Click open space or <kbd>Esc</kbd>: close viewer</li>
                <li><kbd>×</kbd>: close viewer</li>
                <li><kbd>?</kbd>: show or hide these controls</li>
            </ul>
        </section>
    {/if}
    <button class="lightbox-action-button lightbox-help-button" type="button" aria-label={helpOpen?"Hide image viewer controls":"Show image viewer controls"} aria-expanded={helpOpen} onclick={()=>helpOpen=!helpOpen}>?</button>
</div>

<style lang="sass">
    @use "./image-lightbox.sass"
</style>
