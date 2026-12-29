"use strict";
/* 聲島報告主要匯出：PDF / DOCX（離線、無外部函式庫，Web/APK/EXE 共用）
   DOCX：原生 OOXML（可編輯文字/表格，圖表與照片內嵌）
   PDF：報告版面渲染成 A4 分頁影像 PDF（中文不缺字、版面與預覽一致） */
(function (global) {
  const enc = new TextEncoder();
  const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function saveBlob(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /* ---------- ZIP (store) + CRC32 for DOCX ---------- */
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zipStore(files) { // files: [{name, data:Uint8Array}]
    const parts = [], central = []; let offset = 0;
    const u16 = v => new Uint8Array([v & 255, (v >> 8) & 255]);
    const u32 = v => new Uint8Array([v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]);
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const local = [u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size), u16(name.length), u16(0), name, f.data];
      const localLen = local.reduce((s, p) => s + p.length, 0);
      parts.push(...local);
      central.push(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(size), u32(size),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name);
      offset += localLen;
    }
    const centralLen = central.reduce((s, p) => s + p.length, 0);
    parts.push(...central, u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(centralLen), u32(offset), u16(0));
    const total = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(total); let p = 0;
    for (const part of parts) { out.set(part, p); p += part.length; }
    return out;
  }
  /* ---------- DOCX ---------- */
  function dataUrlBytes(url) {
    const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.*)$/i.exec(url || "");
    if (!m) return null;
    const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { ext: m[1].toLowerCase().replace("jpeg", "jpg"), bytes };
  }
  function imageSize(url) {
    return new Promise(resolve => {
      if (typeof Image === "undefined") return resolve({ w: 940, h: 440 });
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 940, h: img.naturalHeight || 440 });
      img.onerror = () => resolve({ w: 940, h: 440 });
      img.src = url;
    });
  }
  async function buildDocxBlob(html, title) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const media = [], rels = [];
    async function imageXml(img) {
      const parsed = dataUrlBytes(img.getAttribute("src") || "");
      if (!parsed) return "";
      const id = media.length + 1, name = `word/media/image${id}.${parsed.ext}`;
      media.push({ name, data: parsed.bytes });
      rels.push({ id: `rId${id + 1}`, target: `media/image${id}.${parsed.ext}` });
      const { w, h } = await imageSize(img.getAttribute("src"));
      const maxCx = 6.2 * 914400, maxCy = 8.6 * 914400;
      let cx = maxCx, cy = Math.round(cx * h / Math.max(1, w));
      if (cy > maxCy) { cy = maxCy; cx = Math.round(cy * w / Math.max(1, h)); }
      const alt = esc(img.getAttribute("alt") || "報告圖片");
      return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${alt}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${alt}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${id + 1}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
    }
    function runs(node, bold, italic) {
      let out = "";
      node.childNodes.forEach(ch => {
        if (ch.nodeType === 3) {
          const t = ch.textContent.replace(/\s+/g, " ");
          if (t.trim()) out += `<w:r>${bold || italic ? `<w:rPr>${bold ? "<w:b/>" : ""}${italic ? "<w:i/>" : ""}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
        } else if (ch.nodeType === 1) {
          const tag = ch.tagName.toLowerCase();
          if (tag === "br") out += "<w:r><w:br/></w:r>";
          else out += runs(ch, bold || tag === "b" || tag === "strong", italic || tag === "i" || tag === "em");
        }
      });
      return out;
    }
    const para = (node, style, center, prefix) => {
      const body = runs(node, false, false);
      if (!body && !prefix) return "";
      return `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${center ? '<w:jc w:val="center"/>' : ""}<w:spacing w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>${prefix ? `<w:r><w:t xml:space="preserve">${esc(prefix)}</w:t></w:r>` : ""}${body}</w:p>`;
    };
    async function tableXml(table) {
      let rows = "";
      for (const tr of table.querySelectorAll("tr")) {
        let cells = "";
        for (const cell of tr.children) {
          const head = cell.tagName.toLowerCase() === "th";
          cells += `<w:tc><w:tcPr>${head ? '<w:shd w:fill="F3ECD8"/>' : ""}<w:vAlign w:val="center"/></w:tcPr>${para(cell, null, true) || "<w:p/>"}</w:tc>`;
        }
        rows += `<w:tr>${cells}</w:tr>`;
      }
      const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(b => `<w:${b} w:val="single" w:sz="6" w:color="BBBBBB"/>`).join("");
      return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>${rows}</w:tbl><w:p/>`;
    }
    async function walk(node) {
      let out = "";
      for (const ch of node.children) {
        const tag = ch.tagName.toLowerCase();
        if (tag === "h1") out += para(ch, "Heading1", true);
        else if (tag === "h2") out += para(ch, "Heading2");
        else if (tag === "h3" || tag === "h4") out += para(ch, "Heading3");
        else if (tag === "p") out += para(ch, null, (ch.className || "").includes("meta"));
        else if (tag === "table") out += await tableXml(ch);
        else if (tag === "img") out += await imageXml(ch);
        else if (tag === "ol" || tag === "ul") {
          let n = 0;
          for (const li of ch.children) out += para(li, null, false, tag === "ol" ? `${++n}. ` : "• ");
        } else if (tag === "div" || tag === "section" || tag === "article") out += await walk(ch);
        else if (ch.textContent.trim()) out += para(ch);
      }
      return out;
    }
    const body = await walk(doc.body);
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Microsoft JhengHei" w:eastAsia="Microsoft JhengHei" w:hAnsi="Microsoft JhengHei"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:spacing w:before="240" w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="111111"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:spacing w:before="360" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:color="C9A227"/></w:pBdr></w:pPr><w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="111111"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:pPr><w:spacing w:before="240" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="25"/><w:color w:val="333333"/></w:rPr></w:style>
</w:styles>`;
    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;
    const exts = [...new Set(media.map(m => m.name.split(".").pop()))];
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map(e => `<Default Extension="${e}" ContentType="image/${e === "jpg" ? "jpeg" : e}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.map(r => `<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${r.target}"/>`).join("")}</Relationships>`;
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title || "聲場測量報告")}</dc:title><dc:creator>聲島 SoundIsland</dc:creator></cp:coreProperties>`;
    const files = [
      { name: "[Content_Types].xml", data: enc.encode(contentTypes) },
      { name: "_rels/.rels", data: enc.encode(rootRels) },
      { name: "docProps/core.xml", data: enc.encode(core) },
      { name: "word/document.xml", data: enc.encode(documentXml) },
      { name: "word/styles.xml", data: enc.encode(styles) },
      { name: "word/_rels/document.xml.rels", data: enc.encode(docRels) },
      ...media
    ];
    return new Blob([zipStore(files)], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  /* ---------- PDF (A4 image pages) ---------- */
  function pdfFromJpegs(pages, title) { // pages: [{bytes,w,h}]
    const parts = [], offsets = []; let len = 0;
    const push = data => { const b = typeof data === "string" ? enc.encode(data) : data; parts.push(b); len += b.length; };
    const obj = (id, body) => { offsets[id] = len; push(`${id} 0 obj\n`); if (typeof body === "function") body(); else push(body); push("\nendobj\n"); };
    push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
    const pageIds = pages.map((_, i) => 3 + i * 3), contentIds = pages.map((_, i) => 4 + i * 3), imageIds = pages.map((_, i) => 5 + i * 3);
    const infoId = 3 + pages.length * 3;
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Kids [${pageIds.map(id => id + " 0 R").join(" ")}] /Count ${pages.length} >>`);
    pages.forEach((pg, i) => {
      obj(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${imageIds[i]} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`);
      const stream = `q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`;
      obj(contentIds[i], `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      obj(imageIds[i], () => {
        push(`<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`);
        push(pg.bytes); push("\nendstream");
      });
    });
    const titleHex = [...String(title || "聲場測量報告")].map(ch => ch.codePointAt(0).toString(16).padStart(4, "0")).join("");
    obj(infoId, `<< /Title <FEFF${titleHex}> /Creator (SoundIsland) /Producer (SoundIsland) >>`);
    const xref = len, count = infoId + 1;
    push(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    push(`trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF`);
    const out = new Uint8Array(len); let p = 0;
    for (const part of parts) { out.set(part, p); p += part.length; }
    return new Blob([out], { type: "application/pdf" });
  }
  async function buildPdfBlob(html, title) {
    const W = 794, root = document.createElement("div");
    root.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    root.style.cssText = `position:absolute;left:-10000px;top:0;width:${W}px;background:#fff;color:#1a1a1a;padding:48px 52px;box-sizing:border-box;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif;font-size:15px;line-height:1.9;`;
    root.innerHTML = `<style>
      h1{color:#111;text-align:center;font-size:24px;letter-spacing:.06em}h2{color:#111;border-bottom:2px solid #c9a227;padding-bottom:4px;margin-top:30px}
      h3{color:#333}p{color:#333}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #bbb;padding:7px 9px;text-align:center;color:#222}
      th{background:#f3ecd8}img{max-width:100%;border-radius:6px}.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}.meta{text-align:center;color:#555}
      </style>` + html;
    document.body.appendChild(root);
    try {
      await Promise.all([...root.querySelectorAll("img")].map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; })));
      const H = Math.ceil(root.scrollHeight);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(root)}</foreignObject></svg>`;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
      const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
      const scale = 2, full = document.createElement("canvas");
      full.width = W * scale; full.height = H * scale;
      const fx = full.getContext("2d"); fx.fillStyle = "#fff"; fx.fillRect(0, 0, full.width, full.height);
      fx.drawImage(img, 0, 0, full.width, full.height);
      URL.revokeObjectURL(url);
      const pageH = Math.floor(W * 297 / 210), pages = [];
      for (let y = 0, n = 1; y < H; y += pageH, n++) {
        const sliceH = Math.min(pageH, H - y), c = document.createElement("canvas");
        c.width = W * scale; c.height = pageH * scale;
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(full, 0, y * scale, W * scale, sliceH * scale, 0, 0, W * scale, sliceH * scale);
        x.fillStyle = "#888"; x.font = `${11 * scale}px sans-serif`; x.textAlign = "center";
        x.fillText(`聲島 SoundIsland · ${title || "聲場測量報告"} · ${n}`, c.width / 2, c.height - 18 * scale);
        const parsed = dataUrlBytes(c.toDataURL("image/jpeg", 0.92));
        pages.push({ bytes: parsed.bytes, w: c.width, h: c.height });
      }
      return pdfFromJpegs(pages, title);
    } finally { root.remove(); }
  }
  async function downloadDocx(html, title, filename) { saveBlob(await buildDocxBlob(html, title), filename); }
  async function downloadPdf(html, title, filename) { saveBlob(await buildPdfBlob(html, title), filename); }
  global.SoundIslandReportExport = { downloadPdf, downloadDocx, buildPdfBlob, buildDocxBlob, _zipStore: zipStore, _pdfFromJpegs: pdfFromJpegs, _crc32: crc32 };
})(typeof window !== "undefined" ? window : globalThis);
