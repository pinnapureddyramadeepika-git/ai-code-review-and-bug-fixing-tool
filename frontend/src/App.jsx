import { useState, useRef } from "react";
import Editor, { DiffEditor } from "@monaco-editor/react";
import axios from "axios";
import {
  ShieldAlert,
  CheckCircle2,
  Play,
  Code2,
  Sparkles,
  GitCompare,
  Upload,
  Download,
  Copy,
  Check,
  FileCode
} from "lucide-react";

const SAMPLE_CODE = `import sqlite3
import subprocess

def fetch_user_data(user_id):
    conn = sqlite3.connect("app.db")
    cursor = conn.cursor()
    # SQL Injection Vulnerability
    query = "SELECT * FROM users WHERE id = '" + user_id + "'"
    cursor.execute(query)
    return cursor.fetchall()

def check_server(ip_address):
    # Command Injection Vulnerability
    subprocess.call("ping -c 1 " + ip_address, shell=True)
`;

export default function App() {
  const [code, setCode] = useState(SAMPLE_CODE);
  const [language, setLanguage] = useState("python");
  const [fileName, setFileName] = useState("sample_buggy.py");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("fixed");
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);

  const apiUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      const res = await axios.post(`${apiUrl}/api/review`, { code, language });
      setResult(res.data);
      setActiveTab("fixed");
    } catch (err) {
      alert("Analysis failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setLoading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post(`${apiUrl}/api/review-file`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setCode(res.data.original_code);
      setLanguage(res.data.detected_language.toLowerCase());
      setResult(res.data);
      setActiveTab("fixed");
    } catch (err) {
      alert("File upload failed: " + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  };

  const handleDownloadFixed = () => {
    if (!result?.fixed_code) return;
    const blob = new Blob([result.fixed_code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fixed_${fileName}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = () => {
    if (!result?.fixed_code) return;
    navigator.clipboard.writeText(result.fixed_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <header className="border-b border-slate-800 bg-slate-900/80 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-lg">
            <Code2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">AI Code Review and Bug Fixing Tool</h1>
            <p className="text-xs text-slate-400">
              Hybrid SAST Scanner • LLM Semantic Engine • Iterative AST Patch Verifier | Team 7
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".py,.js,.jsx,.ts,.tsx,.java,.cpp,.cc,.c,.cs,.go,.php"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2 rounded-lg font-medium text-sm transition cursor-pointer"
          >
            <Upload className="w-4 h-4 text-indigo-400" />
            Upload Code File
          </button>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none"
          >
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="java">Java</option>
            <option value="cpp">C++</option>
            <option value="c">C</option>
          </select>

          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 rounded-lg font-medium text-sm transition cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {loading ? "Analyzing & Fixing..." : "Review & Fix Code"}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
            <span className="text-sm font-medium text-slate-300 truncate">{fileName}</span>
            <span className="text-xs text-slate-500 uppercase">{language}</span>
          </div>
          <div className="h-[540px]">
            <Editor
              height="100%"
              language={language}
              theme="vs-dark"
              value={code}
              onChange={(val) => setCode(val || "")}
              options={{ minimap: { enabled: false }, fontSize: 13, padding: { top: 12 } }}
            />
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-4">
          {!result ? (
            <div className="h-full min-h-[540px] bg-slate-900/40 border border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-8">
              <Sparkles className="w-10 h-10 text-indigo-400 mb-3" />
              <h2 className="text-lg font-semibold text-slate-200">Upload or Paste Code to Begin</h2>
              <p className="text-sm text-slate-400 max-w-md mt-1">
                Click <strong>Upload Code File</strong> to upload any source file, or click{" "}
                <strong>Review & Fix Code</strong> to generate a verified, bug-free version.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                  <p className="text-xs text-slate-400">Code Health Score</p>
                  <p className="text-2xl font-bold text-indigo-400 mt-1">{result.quality_score}/100</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                  <p className="text-xs text-slate-400">Defects & SAST Alerts</p>
                  <p className="text-2xl font-bold text-amber-400 mt-1">
                    {result.issues.length + result.sast_findings.length} Fixed
                  </p>
                </div>
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                  <p className="text-xs text-slate-400">AST Patch Guardrail</p>
                  <div className="flex items-center gap-1.5 mt-2 text-sm font-medium text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {result.ast_verification.valid
                        ? `Verified (${result.ast_iterations} pass)`
                        : "Check Failed"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab("fixed")}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer ${
                      activeTab === "fixed" ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"
                    }`}
                  >
                    <FileCode className="w-4 h-4" /> Corrected Output
                  </button>
                  <button
                    onClick={() => setActiveTab("diff")}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer ${
                      activeTab === "diff" ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"
                    }`}
                  >
                    <GitCompare className="w-4 h-4" /> Side-by-Side Diff
                  </button>
                  <button
                    onClick={() => setActiveTab("issues")}
                    className={`px-3.5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 cursor-pointer ${
                      activeTab === "issues" ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400"
                    }`}
                  >
                    <ShieldAlert className="w-4 h-4" /> Bug Report ({result.issues.length})
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <button
                    onClick={handleDownloadFixed}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download fixed_{fileName}
                  </button>
                </div>
              </div>

              {activeTab === "fixed" && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden h-[410px]">
                  <Editor
                    height="100%"
                    language={language}
                    theme="vs-dark"
                    value={result.fixed_code}
                    options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, padding: { top: 12 } }}
                  />
                </div>
              )}

              {activeTab === "diff" && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden h-[410px]">
                  <DiffEditor
                    height="100%"
                    language={language}
                    theme="vs-dark"
                    original={code}
                    modified={result.fixed_code}
                    options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13 }}
                  />
                </div>
              )}

              {activeTab === "issues" && (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 h-[410px] overflow-y-auto space-y-3">
                  <p className="text-sm text-slate-300 bg-slate-800/60 p-3 rounded-lg">{result.summary}</p>
                  {result.issues.map((issue, idx) => (
                    <div key={idx} className="border border-slate-800 bg-slate-950/60 p-3 rounded-lg">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-200">
                          Line {issue.line}: {issue.title}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                          {issue.severity} • {issue.type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{issue.explanation}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
