"""Browser regression shared by the Petz and Oddballz Picture Gallery checks."""


def verify_replaced_thumbnail(page):
    # Delay the original decode past an external catalog refresh that reuses its filename.
    observed = page.evaluate("""async () => {
        const {createBrowserPictureGalleryPanel} = await import('/shared/browser-picture-gallery-panel.js');
        const container = document.createElement('div');
        document.body.append(container);
        const picture = red => ({width:1, height:1, rgba:Uint8Array.of(red,0,0,255)});
        const photo = (key,id) => ({kind:'photo', key, id, name:key, width:1, height:1, size:4, time:1});
        const original = photo('oddz0.jxl','original'), other = photo('oddz1.jxl','other');
        let items = [original,other], nextListing;
        const pending = new Map();
        const gallery = {
            items() { const read=nextListing; nextListing=undefined; return read ?? items; },
            thumbnail(item) {
                if(item===other)return picture(90);
                return new Promise((resolve,reject)=>pending.set(item.id,{resolve,reject}));
            }
        };
        const panel = createBrowserPictureGalleryPanel({container,gallery,photoAlbum:true});
        const cell = item => container.querySelector('[data-gallery-cell="photo:'+item.key+'"]');
        const red = () => cell(original).querySelector('canvas').getContext('2d').getImageData(0,0,1,1).data[0];
        try {
            await panel.open();
            const search = container.querySelector('[data-gallery-search]');
            const show = container.querySelector('select:has(option[value="favorites"])');
            const firstOption = show.firstElementChild;
            search.value='oddz';search.dispatchEvent(new Event('input'));
            const keptFilters = show.firstElementChild===firstOption;
            search.value='';search.dispatchEvent(new Event('input'));
            for(const item of items)cell(item).querySelector('[data-gallery-pick]').click();
            let finishListing;
            nextListing = new Promise(resolve=>{finishListing=resolve;});
            const staleRefresh = panel.refresh();
            items = [photo(original.key,'replacement'),other];
            await panel.refresh();
            pending.get('replacement').resolve(picture(132));
            await Promise.resolve();
            pending.get('original').resolve(picture(31));
            await Promise.resolve();
            finishListing([original,other]);
            await staleRefresh;
            return [keptFilters,red(),cell(original).getAttribute('aria-selected'),cell(other).getAttribute('aria-selected'),
                    document.activeElement===container.querySelector('[data-gallery-grid]')];
        } finally { panel.close(); container.remove(); }
    }""")
    assert observed == [True, 132, 'false', 'true', True], observed
