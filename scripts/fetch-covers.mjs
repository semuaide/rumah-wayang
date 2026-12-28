import fs from "node:fs";
import path from "node:path";

const BOOKS = [
  { id: "01", title: "Coraline", author: "Neil Gaiman" },
  { id: "02", title: "The Ocean at the End of the Lane", author: "Neil Gaiman" },
  { id: "03", title: "American Gods", author: "Neil Gaiman" },
  { id: "04", title: "The Graveyard Book", author: "Neil Gaiman" },
  { id: "05", title: "Circe", author: "Madeline Miller" },
  { id: "06", title: "The Song of Achilles", author: "Madeline Miller" },
  { id: "07", title: "Norse Mythology", author: "Neil Gaiman" },
  { id: "08", title: "Grimm's Fairy Tales", author: "Jacob Grimm" },
  { id: "09", title: "The Picture of Dorian Gray", author: "Oscar Wilde" },
  { id: "10", title: "Dracula", author: "Bram Stoker" },
  { id: "11", title: "Frankenstein", author: "Mary Shelley" },
  { id: "12", title: "Strange Case of Dr Jekyll and Mr Hyde", author: "Robert Louis Stevenson" },
  { id: "13", title: "Carmilla", author: "Sheridan Le Fanu" },
  { id: "14", title: "The Phantom of the Opera", author: "Gaston Leroux" },
  { id: "15", title: "The Shadow of the Wind", author: "Carlos Ruiz Zafon" },
  { id: "16", title: "Piranesi", author: "Susanna Clarke" },
  { id: "17", title: "Jonathan Strange & Mr Norrell", author: "Susanna Clarke" },
  { id: "18", title: "The Night Circus", author: "Erin Morgenstern" },
];

function getJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xd9 || marker === 0xda) break;
    const len = buf.readUInt16BE(i + 2);
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      const height = buf.readUInt16BE(i + 5);
      const width = buf.readUInt16BE(i + 7);
      return { width, height };
    }
    i += 2 + len;
  }
  return null;
}

async function fetchCover(book) {
  const q = encodeURIComponent(`${book.title} ${book.author}`);
  const url = `https://openlibrary.org/search.json?q=${q}&limit=8&fields=title,author_name,cover_i,isbn`;
  const res = await fetch(url, { headers: { "User-Agent": "RumahWayang/1.0" } });
  const data = await res.json();
  const coverIds = [];
  for (const doc of data.docs || []) {
    if (doc.cover_i && !coverIds.includes(doc.cover_i)) coverIds.push(doc.cover_i);
  }
  for (const cid of coverIds) {
    const imgUrl = `https://covers.openlibrary.org/b/id/${cid}-L.jpg?default=false`;
    try {
      const r = await fetch(imgUrl, { headers: { "User-Agent": "RumahWayang/1.0" } });
      if (!r.ok) continue;
      const arr = Buffer.from(await r.arrayBuffer());
      if (arr.length < 5120) continue;
      const dims = getJpegDimensions(arr);
      if (!dims || dims.width < 150) continue;
      const outPath = path.join("/workspace/rumah-wayang/public/covers", `${book.id}.jpg`);
      fs.writeFileSync(outPath, arr);
      return { id: book.id, title: book.title, bytes: arr.length, width: dims.width, height: dims.height, cid };
    } catch {}
  }
  throw new Error(`No valid cover found for ${book.id} ${book.title}`);
}

const results = [];
for (let i = 0; i < BOOKS.length; i += 4) {
  const batch = BOOKS.slice(i, i + 4);
  const done = await Promise.all(batch.map(fetchCover));
  results.push(...done);
}
console.log(JSON.stringify(results, null, 2));
