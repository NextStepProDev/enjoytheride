import assert from 'node:assert/strict'
import { test } from 'node:test'

// The test renders through Payload's own component, as `components/RichText.tsx` does.
// eslint-disable-next-line no-restricted-imports
import { RichText } from '@payloadcms/richtext-lexical/react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { richTextConverters } from '@/lib/richTextConverters'
import { richTextToc } from '@/lib/toc'

const text = (value: string) => ({
  type: 'text',
  text: value,
  format: 0,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})
const block = (type: string, extra: object, value: string) => ({
  type,
  ...extra,
  version: 1,
  direction: 'ltr',
  format: '',
  indent: 0,
  children: [text(value)],
})
const data = {
  root: {
    type: 'root',
    version: 1,
    direction: 'ltr',
    format: '',
    indent: 0,
    children: [
      block('heading', { tag: 'h2' }, '1. Zgłoszenie udziału'),
      block('paragraph', { textFormat: 0 }, 'Jedziemy w góry'),
      block('heading', { tag: 'h3' }, 'Szczegóły'),
      block('heading', { tag: 'h2' }, '§ 2. Opłaty'),
    ],
  },
}

const render = (headingIds?: Map<object, string>) =>
  renderToStaticMarkup(
    createElement(RichText, {
      data: data as never,
      converters: richTextConverters(undefined, headingIds),
    }),
  )

test('rich text: the contents’ ids land on the rendered H2s, nothing else changes', () => {
  const toc = richTextToc(data)
  const html = render(toc.ids)
  assert.match(html, /<h2 id="zgloszenie-udzialu">1\. Zgłoszenie udziału<\/h2>/)
  assert.match(html, /<h2 id="oplaty">§ 2\. Opłaty<\/h2>/)
  assert.match(html, /<h3>Szczegóły<\/h3>/)
  // Every entry of the contents has its heading.
  for (const { id } of toc.entries) assert.ok(html.includes(`id="${id}"`), id)
  // Without the map, no ids at all.
  assert.doesNotMatch(render(), / id="/)
})

test('rich text: Polish typography still reaches every text node', () => {
  assert.ok(render().includes('w\u00A0góry'), 'no no-break space after a one-letter word')
})
