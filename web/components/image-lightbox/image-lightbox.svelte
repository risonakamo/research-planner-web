<script lang="ts">
    interface Props
    {
        imageURL:string;
        onClose:()=>void;
    }

    let {imageURL,onClose}:Props=$props();
</script>

<div class="lightbox" role="dialog" aria-modal="true" aria-label="Attached image viewer" oncontextmenu={(event:MouseEvent)=>{event.preventDefault();onClose();}} onclick={(event:MouseEvent)=>{if (event.target===event.currentTarget) onClose();}}>
    <button class="lightbox-close" type="button" aria-label="Close image viewer" autofocus onclick={onClose}>×</button>
    <img src={imageURL} alt="Attached research image" />
    <div class="lightbox-caption">Use ← and → to move through this item’s images</div>
</div>

<style lang="sass">
    @use "./image-lightbox.sass"
</style>
