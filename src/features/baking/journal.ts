import { bakes, displayDate, padded, photoLabel } from './bakes';
import { createPager } from './pager';

function onSwipe(target: HTMLElement, step: (direction: number) => void) {
  let start: Touch | undefined;
  let swiped = false;
  target.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
    swiped = false;
  }, { passive: true });
  target.addEventListener('touchcancel', () => { start = undefined; });
  target.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = undefined;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swiped = true;
      step(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
  // A completed swipe on the print must not also open the photo viewer.
  target.addEventListener('click', event => {
    if (swiped && event.detail > 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    swiped = false;
  }, true);
}

function enableClose(dialog: HTMLDialogElement) {
  dialog.querySelector('button')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}

export function enableJournal(section: HTMLElement) {
  const book = section.querySelector<HTMLElement>('.book')!;
  const picture = book.querySelector<HTMLElement>('.picture')!;
  const print = picture.querySelector('button')!;
  const cover = print.querySelector('img')!;
  const story = book.querySelector<HTMLElement>('.entry')!;
  const post = story.querySelector('a')!;
  const controls = book.querySelector<HTMLElement>('.book-controls')!;
  const collection = section.querySelector<HTMLDialogElement>('.collection')!;
  const choices = collection.querySelectorAll<HTMLButtonElement>('.photos button');
  const viewer = section.querySelector<HTMLDialogElement>('.viewer')!;
  const image = viewer.querySelector('img')!;
  const paging = viewer.querySelector<HTMLElement>('.paging')!;
  let current = bakes[0];
  let photo = 0;

  function render(index: number) {
    current = bakes[index];
    const [first, second] = current.title;
    const title = story.querySelector('h3')!;
    title.replaceChildren(first);
    if (second) title.append(document.createElement('br'), ' ' + second);
    story.querySelector('p')!.textContent = current.story;
    const time = story.querySelector('time')!;
    time.dateTime = current.date;
    time.textContent = displayDate(current);
    post.href = current.link;
    picture.dataset.bake = current.id;
    cover.alt = current.photos[0].alt;
    cover.src = current.photos[0].src;
    print.setAttribute('aria-label', photoLabel(current));
    print.querySelector('.jot span')!.textContent = current.note;
    controls.querySelector('b')!.textContent = padded(index + 1);
    choices.forEach((choice, i) => choice.setAttribute('aria-current', String(i === index)));
  }

  const pager = createPager(book, bakes.length, render);
  const [prev, next] = controls.querySelectorAll<HTMLButtonElement>('.paging button');
  prev.addEventListener('click', () => pager.step(-1));
  next.addEventListener('click', () => pager.step(1));
  post.addEventListener('pointerdown', pager.settle);
  controls.querySelector('.all-bakes')!.addEventListener('click', () => {
    pager.settle();
    collection.showModal();
  });
  choices.forEach((choice, index) => choice.addEventListener('click', () => {
    collection.close();
    if (book.getBoundingClientRect().top < document.querySelector('header')!.offsetHeight) {
      section.scrollIntoView({ block: 'start' });
    }
    pager.select(index);
  }));

  function showPhoto(index: number) {
    const { photos } = current;
    photo = (index + photos.length) % photos.length;
    image.alt = photos[photo].alt;
    image.src = photos[photo].src;
    paging.hidden = photos.length === 1;
    paging.querySelector('span')!.textContent = (photo + 1) + ' / ' + photos.length;
  }

  print.addEventListener('click', () => {
    pager.settle();
    viewer.querySelector('h3')!.textContent = current.title.join(' ');
    showPhoto(0);
    viewer.showModal();
  });
  const [previousPhoto, nextPhoto] = paging.querySelectorAll('button');
  previousPhoto.addEventListener('click', () => showPhoto(photo - 1));
  nextPhoto.addEventListener('click', () => showPhoto(photo + 1));
  enableClose(collection);
  enableClose(viewer);
  onSwipe(print, pager.step);
  onSwipe(image, dir => showPhoto(photo + dir));

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || collection.open ||
        (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    const dir = event.key === 'ArrowLeft' ? -1 : 1;
    if (viewer.open) showPhoto(photo + dir);
    else {
      const target = event.target;
      if (!(target instanceof Node) || !(book.contains(target) || target === section || target === document.body)) return;
      if (!document.querySelector('.desktop-nav a[href="#baking"][aria-current]')) return;
      pager.step(dir);
    }
    event.preventDefault();
  });
  controls.hidden = false;
  print.disabled = false;
}
