const triggers = '[data-gallery-trigger]';
const gallerySelector = '[data-photo-gallery], #dream-single-post-content';
const english = document.documentElement.lang.startsWith('en');
const copy = english ? {
  open: 'View full-size image', dialog: 'Photo gallery', close: 'Close', zoom: 'Zoom',
  previous: 'Previous photo', next: 'Next photo', error: 'The image could not be loaded.',
  download: 'Download image', openImage: 'Open full-size image', details: 'Photo details',
  camera: 'Camera', lens: 'Lens', exposure: 'Exposure', focal: 'Focal length',
  dimensions: 'Dimensions', takenAt: 'Captured', downloadFallback: 'Open the image in a new tab to save it.'
} : {
  open: '查看大图', dialog: '照片浏览', close: '关闭', zoom: '缩放',
  previous: '上一张', next: '下一张', error: '无法加载照片。',
  download: '下载照片', openImage: '打开大图', details: '照片信息', camera: '相机',
  lens: '镜头', exposure: '快门', focal: '焦距', dimensions: '尺寸',
  takenAt: '拍摄时间', downloadFallback: '请在新标签页打开并保存照片。'
};

function imageURL(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, document.baseURI);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
}

function useFallback(image) {
  if (!(image instanceof HTMLImageElement)) return;
  const url = imageURL(image.dataset.galleryFallback);
  if (!url) return;
  delete image.dataset.galleryFallback;
  image.src = url.href;
}

document.addEventListener('error', event => useFallback(event.target), true);
for (const image of document.querySelectorAll('img[data-gallery-fallback]')) {
  if (image.complete && !image.naturalWidth) useFallback(image);
}

const article = document.querySelector('#dream-single-post-content');
if (article) {
  for (const image of article.querySelectorAll('img[data-gallery-inline], figure > img, p > img')) {
    if (image.closest('a, button, picture, svg')) continue;
    if (!image.dataset.galleryInline && !image.closest('figure') && image.parentElement.textContent.trim()) continue;
    const imageSrc = image.dataset.galleryInline || image.getAttribute('src');
    const url = imageSrc && imageURL(imageSrc);
    if (!url || /\.svg$/i.test(url.pathname)) continue;
    const link = document.createElement('a');
    link.href = url.href;
    link.dataset.galleryTrigger = '';
    link.dataset.galleryCaption = image.title;
    if (image.dataset.galleryExifUrl) link.dataset.galleryExifUrl = image.dataset.galleryExifUrl;
    link.setAttribute('aria-label', image.alt || copy.open);
    image.before(link);
    link.append(image);
  }
  let adjacent = [];
  function packAdjacent() {
    if (adjacent.length > 1) {
      const group = document.createElement('div');
      group.className = 'post-justified-row';
      group.dataset.justifiedRow = '';
      adjacent[0].before(group);
      group.append(...adjacent);
    }
    adjacent = [];
  }
  for (const child of [...article.children]) {
    const photo = child.matches('figure') && child.querySelector(':scope > a[data-gallery-trigger] > img[width][height]');
    const ratio = photo && Number(photo.getAttribute('width')) / Number(photo.getAttribute('height'));
    if (!Number.isFinite(ratio) || ratio <= 0) {
      packAdjacent();
      continue;
    }
    child.dataset.photoRatio = String(ratio);
    child.style.setProperty('--photo-ratio', ratio);
    adjacent.push(child);
    if (adjacent.length === 4) packAdjacent();
  }
  packAdjacent();
}

const rows = document.querySelectorAll('[data-justified-row]');
if (rows.length && 'ResizeObserver' in window) {
  import('../vendor/justified-layout-4.1.0/justified-layout.min.js').then(({default: justifiedLayout}) => {
    const observer = new ResizeObserver(entries => {
      for (const {target, contentRect: {width}} of entries) {
        if (width <= 0 || target.dataset.layoutWidth === String(width)) continue;
        target.dataset.layoutWidth = String(width);
        const cells = [...target.children];
        const ratios = cells.map(cell => Number(cell.dataset.photoRatio));
        const spacing = parseFloat(getComputedStyle(target).columnGap) || 0;
        const widthWithoutGaps = width - spacing * (cells.length - 1);
        if (widthWithoutGaps <= 0 || ratios.some(ratio => !Number.isFinite(ratio) || ratio <= 0)) continue;
        // Each authored row already has responsive, ratio-sized HTML. Use the same target
        // height in the geometry so enhancement does not shift the surrounding text.
        const height = widthWithoutGaps / ratios.reduce((sum, ratio) => sum + ratio, 0);
        const {boxes} = justifiedLayout(ratios, {
          containerWidth: width, containerPadding: 0, boxSpacing: spacing,
          targetRowHeight: height, targetRowHeightTolerance: 0.01, widowLayoutStyle: 'justify'
        });
        if (boxes.length === cells.length && boxes.every(box => box.top === 0)) {
          boxes.forEach((box, i) => cells[i].style.setProperty('--layout-width', box.width + 'px'));
        }
      }
    });
    rows.forEach(row => observer.observe(row));
  }).catch(() => {});
}

function readExif(link) {
  try { return JSON.parse(link.dataset.galleryExif || 'null'); }
  catch { return null; }
}

function slideData(link) {
  const image = link.querySelector('img');
  const src = imageURL(link.getAttribute('href'));
  if (!image || !src) return null;
  const thumb = image.currentSrc || image.src;
  const attrWidth = Number(image.getAttribute('width'));
  const attrHeight = Number(image.getAttribute('height'));
  const width = attrWidth || image.naturalWidth || 1200;
  const height = attrHeight || image.naturalHeight || 900;
  return {
    element: link, src: src.href, msrc: thumb, width, height,
    dimensionsKnown: src.searchParams.get('variant') !== 'full' &&
      (Boolean(attrWidth && attrHeight) || (image.complete && src.href === thumb)),
    alt: image.alt, caption: link.dataset.galleryCaption || link.closest('figure')?.querySelector('figcaption')?.textContent.trim(),
    exif: readExif(link), exifURL: imageURL(link.dataset.galleryExifUrl),
    photoName: (src.pathname.split('/').pop() || 'photo') + (src.searchParams.has('variant') ? '.webp' : '')
  };
}

async function sizeOnDemand(slide) {
  if (slide.dimensionsKnown) return;
  const image = new Image();
  image.src = slide.src;
  if (typeof image.decode !== 'function') return;
  let timeout;
  try {
    await Promise.race([image.decode(), new Promise(resolve => { timeout = setTimeout(resolve, 800); })]);
    if (image.naturalWidth && image.naturalHeight) {
      slide.width = image.naturalWidth;
      slide.height = image.naturalHeight;
    }
  } catch {} finally { clearTimeout(timeout); }
}

function detailRows(exif) {
  if (!exif || typeof exif !== 'object') return [];
  const n = value => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
  const s = value => typeof value === 'string' ? value.trim() : '';
  const exposure = n(exif.exposureTime);
  const shutter = exposure && (exposure < 1 && Number.isInteger(1 / exposure) ? '1/' + 1 / exposure + ' s' : exposure + ' s');
  return [
    [copy.camera, [s(exif.make), s(exif.model)].filter(Boolean).join(' ')],
    [copy.lens, s(exif.lens)], [copy.exposure, shutter],
    ['ISO', n(exif.iso)], ['ƒ', n(exif.fNumber) && 'ƒ/' + exif.fNumber],
    [copy.focal, n(exif.focalLength) && exif.focalLength + ' mm'],
    [copy.dimensions, n(exif.width) && n(exif.height) && exif.width + ' × ' + exif.height + ' px'],
    [copy.takenAt, s(exif.takenAt).replace('T', ' ')]
  ].filter(([, value]) => value);
}

function renderDetails(container, slide) {
  container.replaceChildren();
  if (!slide) return;
  if (slide.caption) {
    const caption = document.createElement('p');
    caption.textContent = slide.caption;
    container.append(caption);
  }
  const pairs = detailRows(slide.exif);
  if (!pairs.length) return;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const list = document.createElement('dl');
  summary.textContent = copy.details;
  for (const [label, value] of pairs) {
    const record = document.createElement('div');
    const key = document.createElement('dt');
    const text = document.createElement('dd');
    key.textContent = label + ' ';
    text.textContent = value;
    record.append(key, text);
    list.append(record);
  }
  details.append(summary, list);
  container.append(details);
}

function configureOverlay(viewer, gallery) {
  viewer.on('uiRegister', () => {
    viewer.ui.registerElement({
      name: 'gallery-info', order: 9, appendTo: 'root',
      onInit(element) {
        element.setAttribute('aria-live', 'polite');
        viewer.on('change', async () => {
          const slide = viewer.currSlide?.data;
          renderDetails(element, slide);
          if (!slide?.exifURL || slide.exifRequest) return;
          slide.exifRequest = true;
          try {
            const response = await fetch(slide.exifURL, {credentials:'omit'});
            if (!response.ok) return;
            slide.exif = (await response.json()).capture;
            if (viewer.currSlide?.data === slide) renderDetails(element, slide);
          } catch {}
        });
      }
    });
    viewer.ui.registerElement({
      name: 'gallery-download', order: 8, appendTo: 'bar', isButton: true, tagName: 'a',
      html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v12m-5-5 5 5 5-5M5 15v5h14v-5"/></svg>',
      onInit(link) {
        link.target = '_blank';
        link.rel = 'noopener';
        viewer.on('change', () => {
          const slide = viewer.currSlide?.data;
          link.href = slide.src;
          link.download = slide.photoName;
          link.setAttribute('aria-label', copy.download);
          link.title = copy.download;
        });
        link.addEventListener('click', async event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const url = imageURL(link.href);
          if (!url || url.origin === location.origin || link.dataset.openImage === url.href) return;
          event.preventDefault();
          event.stopPropagation();
          if (link.getAttribute('aria-disabled') === 'true') return;
          const name = link.download;
          link.setAttribute('aria-disabled', 'true');
          try {
            const response = await fetch(url.href, {credentials: 'omit', signal: AbortSignal.timeout(10000)});
            if (!response.ok) throw Error('Image unavailable');
            const blob = await response.blob();
            if (!blob.type.startsWith('image/')) throw Error('The image host returned another file type');
            const href = URL.createObjectURL(blob);
            const download = document.createElement('a');
            download.href = href;
            download.download = name;
            document.body.append(download);
            download.click();
            download.remove();
            setTimeout(() => URL.revokeObjectURL(href), 1000);
          } catch {
            if (link.href !== url.href) return;
            link.dataset.openImage = url.href;
            link.removeAttribute('download');
            link.setAttribute('aria-label', copy.openImage);
            link.title = copy.downloadFallback;
            const state = viewer.element.querySelector('.pswp__gallery-info');
            if (state) {
              const fallback = document.createElement('a');
              fallback.href = url.href;
              fallback.rel = 'noopener';
              fallback.target = '_blank';
              fallback.textContent = copy.downloadFallback;
              state.append(fallback);
            }
          } finally {
            link.removeAttribute('aria-disabled');
          }
        });
      }
    });
  });
  viewer.on('afterInit', () => viewer.element?.setAttribute('aria-label', gallery.dataset.galleryLabel || copy.dialog));
}

let opening = false;
let active = null;
let corePromise;
document.addEventListener('click', async event => {
  const link = event.target.closest?.(triggers);
  if (!link || event.defaultPrevented || event.button > 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const gallery = link.closest(gallerySelector);
  if (!gallery || !imageURL(link.getAttribute('href'))) return;
  event.preventDefault();
  if (opening || active) return;
  const items = [...gallery.querySelectorAll(triggers)].map(slideData).filter(Boolean);
  const index = items.findIndex(slide => slide.element === link);
  if (index < 0) { location.assign(link.href); return; }
  opening = true;
  try {
    corePromise ||= import('../vendor/photoswipe-5.4.4/photoswipe.esm.min.js');
    const [{default: PhotoSwipe}] = await Promise.all([corePromise, sizeOnDemand(items[index])]);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const viewer = new PhotoSwipe({
      dataSource: items, index, loop: items.length > 2, trapFocus: true, returnFocus: false,
      bgOpacity: .94, preload: [0, 1], showHideAnimationType: reducedMotion ? 'none' : 'fade',
      closeTitle: copy.close, zoomTitle: copy.zoom, arrowPrevTitle: copy.previous, arrowNextTitle: copy.next, errorMsg: copy.error
    });
    configureOverlay(viewer, gallery);
    viewer.on('destroy', () => { active = null; if (link.isConnected) link.focus({preventScroll: true}); });
    viewer.init();
    active = viewer;
  } catch {
    corePromise = undefined;
    location.assign(link.href);
  } finally { opening = false; }
});
