from app.ai import analyze_ai


def analyze_document_blocks(blocks: list[str], rules: dict) -> list[dict]:
    return analyze_ai(blocks, rules)
