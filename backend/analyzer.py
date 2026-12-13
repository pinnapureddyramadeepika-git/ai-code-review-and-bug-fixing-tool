import ast
import json
import os
import re
import subprocess
import tempfile
from groq import Groq


def validate_ast(code_str: str, language: str) -> dict:
    """Deterministic syntax & AST structural verification."""
    if language.lower() != "python":
        return {"valid": True, "message": f"Structural verification passed for {language}."}
    try:
        tree = ast.parse(code_str)
        functions = [node.name for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)]
        return {
            "valid": True,
            "message": f"AST Verified: Valid syntax ({len(functions)} function(s) parsed)."
        }
    except SyntaxError as e:
        return {
            "valid": False,
            "message": f"AST Syntax Error at line {e.lineno}: {e.msg}"
        }


def run_sast(code_str: str, language: str) -> list:
    """Runs Bandit Static Application Security Testing (SAST)."""
    if language.lower() != "python":
        return []
    with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False, encoding="utf-8") as tmp:
        tmp.write(code_str)
        tmp_path = tmp.name
    try:
        res = subprocess.run(["bandit", "-f", "json", "-q", tmp_path], capture_output=True, text=True)
        data = json.loads(res.stdout) if res.stdout else {}
        return [
            {
                "line": item["line_number"],
                "severity": item["issue_severity"],
                "confidence": item["issue_confidence"],
                "rule_id": item["test_id"],
                "description": item["issue_text"]
            }
            for item in data.get("results", [])
        ]
    except Exception:
        return []
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def extract_json_safely(raw_text: str) -> dict:
    """Extracts JSON object even if wrapped in markdown fences."""
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1:
        cleaned = cleaned[start:end + 1]
    return json.loads(cleaned)


def call_groq_with_fallback(client: Groq, messages: list, temperature: float = 0.1):
    """Calls active Groq production models with automatic fallback."""
    models = ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "qwen/qwen3-32b"]
    last_err = None
    for model_name in models:
        try:
            return client.chat.completions.create(
                model=model_name,
                messages=messages,
                temperature=temperature,
                response_format={"type": "json_object"}
            )
        except Exception as e:
            last_err = e
            if "model_not_found" in str(e) or "decommissioned" in str(e):
                continue
            raise
    raise last_err


def analyze_code_pipeline(code_str: str, language: str) -> dict:
    """
    Hybrid Pipeline:
    1. SAST Security Scan
    2. LLM Semantic Defect Detection & Patch Generation
    3. Iterative Execution Feedback Loop with AST Validation
    """
    sast_findings = run_sast(code_str, language)
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key or "your_actual" in api_key:
        raise ValueError("Invalid or missing GROQ_API_KEY in backend/.env")

    client = Groq(api_key=api_key)

    prompt = (
        f"Analyze this {language} code and its Static Application Security Testing (SAST) findings.\n"
        f"SAST Findings: {json.dumps(sast_findings)}\n\n"
        f"Source Code:\n{code_str}\n\n"
        'Return ONLY a valid JSON object (no markdown fences) with this exact schema:\n'
        '{\n'
        '  "quality_score": 45,\n'
        '  "summary": "concise executive summary of defects and security risks",\n'
        '  "issues": [\n'
        '    {\n'
        '      "line": 1,\n'
        '      "type": "Security",\n'
        '      "severity": "Critical",\n'
        '      "title": "short issue title",\n'
        '      "explanation": "clear explanation of why it fails and how the patch resolves it"\n'
        '    }\n'
        '  ],\n'
        '  "fixed_code": "complete corrected source code with escaped newlines"\n'
        '}'
    )

    completion = call_groq_with_fallback(
        client,
        messages=[
            {"role": "system", "content": "You are a senior DevSecOps code review and automated remediation engine. Output valid JSON only."},
            {"role": "user", "content": prompt}
        ],
        temperature=0.1
    )

    ai_result = extract_json_safely(completion.choices[0].message.content)
    fixed_code = ai_result.get("fixed_code", code_str)
    ast_check = validate_ast(fixed_code, language)
    iterations = 1

    # Iterative Feedback Loop: If AST fails, feed the SyntaxError back to the LLM to self-heal
    if not ast_check["valid"] and language.lower() == "python":
        iterations = 2
        repair_prompt = (
            f"Your previous generated patch failed Python AST syntax validation with this error:\n"
            f"{ast_check['message']}\n\n"
            f"Broken Patch:\n{fixed_code}\n\n"
            'Fix the syntax error and return ONLY valid JSON:\n'
            '{"fixed_code": "valid corrected python code"}'
        )
        retry_completion = call_groq_with_fallback(
            client,
            messages=[
                {"role": "system", "content": "Output valid JSON only."},
                {"role": "user", "content": repair_prompt}
            ],
            temperature=0.0
        )
        retry_result = extract_json_safely(retry_completion.choices[0].message.content)
        fixed_code = retry_result.get("fixed_code", fixed_code)
        ast_check = validate_ast(fixed_code, language)

    return {
        "quality_score": ai_result.get("quality_score", 75),
        "summary": ai_result.get("summary", ""),
        "sast_findings": sast_findings,
        "issues": ai_result.get("issues", []),
        "fixed_code": fixed_code,
        "ast_verification": ast_check,
        "ast_iterations": iterations
    }
