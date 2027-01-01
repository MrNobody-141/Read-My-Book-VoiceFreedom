import JSZip from 'jszip';
import { extractDocxText, extractEpubText } from '../src/features/library/archiveImport';

async function zipBuffer(files: Record<string, string>): Promise<ArrayBuffer> {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) {
    zip.file(name, content);
  }
  return zip.generateAsync({ type: 'arraybuffer' });
}

describe('archiveImport', () => {
  test('extracts EPUB chapters in spine order and strips markup/scripts', async () => {
    const buffer = await zipBuffer({
      'META-INF/container.xml': `<?xml version="1.0"?>
        <container>
          <rootfiles>
            <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
          </rootfiles>
        </container>`,
      'OEBPS/content.opf': `<?xml version="1.0"?>
        <package>
          <manifest>
            <item id="ch1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
            <item id="ch2" href="chapter2.xhtml" media-type="application/xhtml+xml"/>
          </manifest>
          <spine>
            <itemref idref="ch2"/>
            <itemref idref="ch1"/>
          </spine>
        </package>`,
      'OEBPS/chapter1.xhtml': '<html><body><h1>Chapter One</h1><p>First &amp; foremost.</p></body></html>',
      'OEBPS/chapter2.xhtml': '<html><head><script>ignored()</script></head><body><p>Second chapter.</p></body></html>',
    });

    await expect(extractEpubText(buffer)).resolves.toContain('Second chapter.\n\nChapter One');
    await expect(extractEpubText(buffer)).resolves.toContain('First & foremost.');
    await expect(extractEpubText(buffer)).resolves.not.toContain('ignored()');
  });

  test('extracts DOCX paragraphs and table text in document order', async () => {
    const buffer = await zipBuffer({
      'word/document.xml': `<?xml version="1.0"?>
        <w:document xmlns:w="urn:test">
          <w:body>
            <w:p><w:r><w:t>Alpha </w:t></w:r><w:r><w:t>beta.</w:t></w:r></w:p>
            <w:tbl><w:tr><w:tc><w:p><w:r><w:t>Cell text</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
          </w:body>
        </w:document>`,
    });

    await expect(extractDocxText(buffer)).resolves.toBe('Alpha beta.\n\nCell text');
  });

  test('rejects invalid archives', async () => {
    const invalid = new TextEncoder().encode('not a zip').buffer;
    await expect(extractEpubText(invalid)).rejects.toThrow(/EPUB|archive/i);
    await expect(extractDocxText(invalid)).rejects.toThrow(/DOCX|archive/i);
  });
});
