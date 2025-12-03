import re
def split_text_into_blocks(text: str) -> list[str]:
    parts = re.split(r"\n\s*\n+", text.strip(), flags=re.MULTILINE)
    blocks = []
    for p in parts:
        b = re.sub(r"\s+", " ", p.strip())
        if b: blocks.append(b)
    return blocks
