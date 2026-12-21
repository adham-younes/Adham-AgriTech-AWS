import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'
import { visit } from 'unist-util-visit'
import type { Root } from 'mdast'
import styles from './assistant-reply.module.css'

function inlineBreaks() {
  return (tree: Root) => {
    visit(tree, 'html', (node, index, parent) => {
      if (parent && index !== undefined && /^<br\s*\/?\s*>$/i.test(node.value)) {
        parent.children[index] = { type: 'break' }
      }
    })
  }
}

export default function AssistantReply({ text, language }: {text: string; language: string}) {
  return <div className={styles.message}>
    <Markdown remarkPlugins={[remarkGfm, inlineBreaks, remarkBreaks]} skipHtml components={{
      a: ({href, children}) => href ? <a href={href} rel="noreferrer">{children}</a> : <span>{children}</span>,
      img: ({alt}) => alt ? <span>{alt}</span> : null,
      table: ({children}) => <div className={styles.tableScroll} tabIndex={0} role="region"
        aria-label={language === 'ar' ? 'جدول في رد المساعد' : 'Table in the assistant’s reply'}>
        <table>{children}</table>
      </div>,
    }}>{text}</Markdown>
  </div>
}
