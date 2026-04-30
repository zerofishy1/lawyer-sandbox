let pdfWorkerReady = false

async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist')
  if (!pdfWorkerReady) {
    ;(pdfjsLib as any).GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
    pdfWorkerReady = true
  }
  return pdfjsLib
}

export async function readTextFile(file: File): Promise<string> {
  const text = await file.text()
  return text
}

export async function readMarkdown(file: File): Promise<string> {
  const text = await file.text()
  return text
}

export async function readDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth')
  const arrayBuffer = await file.arrayBuffer()
  const { value } = await mammoth.extractRawText({ arrayBuffer })
  return value
}

export async function readPdf(file: File): Promise<string> {
  const pdfjsLib = await loadPdfJs()
  const buffer = await file.arrayBuffer()
  const pdf = await (pdfjsLib as any).getDocument({ data: buffer }).promise
  let text = ''
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const strings = (content.items as any[]).map((item: any) => item.str)
    text += strings.join(' ') + '\n\n'
  }
  return text
}

export function chooseReader(file: File): (f: File) => Promise<string> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.txt')) return readTextFile
  if (name.endsWith('.md')) return readMarkdown
  if (name.endsWith('.docx')) return readDocx
  if (name.endsWith('.pdf')) return readPdf
  return readTextFile
}
