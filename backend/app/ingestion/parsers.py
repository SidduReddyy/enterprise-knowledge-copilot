import os
import logging
from typing import List, Dict, Any, Optional
from pypdf import PdfReader
from docx import Document as DocxDocument
from app.ingestion.cleaner import clean_text

logger = logging.getLogger(__name__)


class DocumentParseError(Exception):
    """Raised when document parsing or text extraction fails."""
    pass


def parse_pdf(file_path: str) -> List[Dict[str, Any]]:
    """
    Extract text from a PDF file page by page with text cleaning.
    Returns: [{"text": str, "page": int, "char_count": int}]
    """
    results = []
    try:
        reader = PdfReader(file_path)
        if len(reader.pages) == 0:
            raise DocumentParseError("PDF contains 0 pages.")

        for page_num, page in enumerate(reader.pages, start=1):
            raw_text = page.extract_text() or ""
            cleaned = clean_text(raw_text)
            if cleaned:
                results.append({
                    "text": cleaned,
                    "page": page_num,
                    "char_count": len(cleaned),
                })
    except Exception as e:
        logger.error(f"Failed to parse PDF file {file_path}: {e}")
        raise DocumentParseError(f"PDF extraction failed: {str(e)}")

    if not results:
        raise DocumentParseError("No readable text could be extracted from PDF (file may be scanned/image-only).")
    return results


def parse_docx(file_path: str) -> List[Dict[str, Any]]:
    """
    Extract text from a DOCX file paragraph by paragraph and table by table.
    Returns: [{"text": str, "page": 1, "char_count": int}]
    """
    results = []
    try:
        doc = DocxDocument(file_path)
        paragraphs_text = []

        for p in doc.paragraphs:
            cleaned_p = clean_text(p.text)
            if cleaned_p:
                paragraphs_text.append(cleaned_p)

        # Extract table rows
        for table in doc.tables:
            for row in table.rows:
                cells = [clean_text(cell.text) for cell in row.cells if clean_text(cell.text)]
                if cells:
                    paragraphs_text.append(" | ".join(cells))

        full_text = "\n\n".join(paragraphs_text)
        if full_text.strip():
            results.append({
                "text": full_text.strip(),
                "page": 1,
                "char_count": len(full_text.strip()),
            })
    except Exception as e:
        logger.error(f"Failed to parse DOCX file {file_path}: {e}")
        raise DocumentParseError(f"DOCX extraction failed: {str(e)}")

    if not results:
        raise DocumentParseError("No readable text found in DOCX file.")
    return results


def parse_txt(file_path: str) -> List[Dict[str, Any]]:
    """
    Extract text from a plain TXT or Markdown file with multi-codec fallback.
    Returns: [{"text": str, "page": 1, "char_count": int}]
    """
    text = ""
    read_success = False

    for encoding in ["utf-8", "utf-8-sig", "latin-1", "cp1252"]:
        try:
            with open(file_path, "r", encoding=encoding) as f:
                text = f.read()
            read_success = True
            break
        except (UnicodeDecodeError, LookupError):
            continue
        except Exception as e:
            raise DocumentParseError(f"TXT reading error: {str(e)}")

    if not read_success or not text.strip():
        raise DocumentParseError("TXT file is empty or contains unreadable byte sequences.")

    cleaned = clean_text(text)
    if not cleaned:
        raise DocumentParseError("TXT file contained only whitespace/control characters.")

    return [{
        "text": cleaned,
        "page": 1,
        "char_count": len(cleaned),
    }]


def extract_document_content(file_path: str, file_type: str) -> List[Dict[str, Any]]:
    """
    Unified extraction dispatcher based on file extension.
    """
    if not os.path.exists(file_path):
        raise DocumentParseError(f"File not found on storage: {file_path}")

    ext = file_type.lower().replace(".", "")
    if ext == "pdf":
        return parse_pdf(file_path)
    elif ext in ["docx", "doc"]:
        return parse_docx(file_path)
    elif ext in ["txt", "md", "markdown"]:
        return parse_txt(file_path)
    else:
        raise DocumentParseError(f"Unsupported file format for extraction: '{ext}'")
