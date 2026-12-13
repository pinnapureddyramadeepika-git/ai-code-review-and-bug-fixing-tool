# AI Code Review and Bug Fixing Tool

An automated **DevSecOps Code Review & Self-Healing Remediation Platform** built as a 4th-year B.Tech Computer Science & Engineering Capstone Project (**Team 7**).

The system analyzes pasted source code or uploaded files using a **three-stage hybrid pipeline**—combining deterministic Static Application Security Testing (**Bandit SAST**), semantic defect reasoning via **Groq LLMs (`llama-3.3-70b-versatile`)**, and an **iterative Abstract Syntax Tree (AST) verification guardrail**—to deliver syntax-verified, vulnerability-free patches with side-by-side diffs.

---

## Live Deployments

* **Web Application (Frontend):** [https://ai-code-review-and-bug-fixing-tool-rose.vercel.app](https://ai-code-review-and-bug-fixing-tool-rose.vercel.app)
* **REST API & Interactive Swagger Docs (Backend):** [https://ai-code-review-and-bug-fixing-tool.onrender.com/docs](https://ai-code-review-and-bug-fixing-tool.onrender.com/docs)
* **CI/CD Automation:** Automated Pull Request review workflow active via `.github/workflows/ai-pr-review.yml`

---

## Hybrid Pipeline Architecture

```text
[Source Code / File Upload]
          |
          v
1. Bandit SAST Scanner ------> Detects CWE vulnerabilities (SQLi, Command Injection, hardcoded secrets)
          |
          v
2. Groq LLM Semantic Engine -> Correlates SAST findings with logic/runtime bugs & generates patched code
          |
          v
3. Iterative AST Guardrail --> Parses generated patch via Python ast.parse(); feeds SyntaxError back
          |                    for automated self-healing if invalid
          v
[Verified Patch + Side-by-Side Monaco Diff + Health Score + Bug Report]
