import re
import unicodedata


def clean_text(raw_text: str) -> str:
    """
    Cleans extracted document text to optimize downstream embedding and retrieval:
    - Unicode normalization (NFKC)
    - Stripping non-printable control characters (retaining newlines and tabs)
    - Removing excessive whitespace and duplicate empty lines
    - Standardizing quotation marks and dashes
    - Preserving semantic paragraph boundaries
    """
    if not raw_text:
        return ""

    # 1. Normalize unicode (handles ligatures, accented chars, full-width punctuation)
    text = unicodedata.normalize("NFKC", raw_text)

    # 2. Replace Windows CRLF and legacy CR with standard LF
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    # 3. Strip non-printable ASCII/Unicode control characters (keep \n and \t)
    text = "".join(ch for ch in text if ch == "\n" or ch == "\t" or unicodedata.category(ch)[0] != "C")

    # 4. Standardize typographic quotation marks and dashes
    text = re.sub(r'[\u201c\u201d\u201e\u201f]', '"', text)
    text = re.sub(r'[\u2018\u2019]', "'", text)
    text = re.sub(r'[\u2013\u2014]', "-", text)

    # 5. Replace runs of horizontal whitespace (spaces, tabs) with a single space
    text = re.sub(r'[ \t]+', ' ', text)

    # 6. Collapse 3 or more consecutive newlines into exactly two (preserving paragraph breaks)
    text = re.sub(r'\n{3,}', '\n\n', text)

    return text.strip()
