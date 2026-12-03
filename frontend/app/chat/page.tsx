"use client";

import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  Paperclip,
  Send,
  Bot,
  User as UserIcon,
  Loader2,
  Database,
  Brain,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import type { UploadedDocument } from "@/types/workspace";

type ChatMode = "rag" | "agent";

type Source = {
  filename: string;
  chunk_index: number;
  similarity: number;
};

type ToolCall = {
  tool: string;
  status: string;
};

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  toolCalls?: ToolCall[];
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to Expert Assistant. Upload documents for RAG answers, or switch to AI Agent mode to search notes, list events and create reminders.",
    },
  ]);

  const [mode, setMode] = useState<ChatMode>("rag");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docs, setDocs] = useState<UploadedDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;

    apiFetch<UploadedDocument[]>("/api/documents")
      .then((result) => {
        if (active) setDocs(result);
      })
      .catch(() => {
        // The user may not be signed in yet.
      });

    return () => {
      active = false;
    };
  }, []);

  async function refreshDocuments() {
    const result = await apiFetch<UploadedDocument[]>("/api/documents");
    setDocs(result);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploaded = await apiFetch<UploadedDocument>(
        "/api/documents/upload",
        { method: "POST", body: formData }
      );

      setDocs((previous) => [uploaded, ...previous]);

      const indexed = await apiFetch<{ chunks_created: number }>(
        `/api/rag/index/${uploaded.id}`,
        { method: "POST" }
      );

      setMessages((previous) => [
        ...previous,
        {
          id: `index-${Date.now()}`,
          role: "assistant",
          content: `${uploaded.filename} was uploaded and indexed into ${indexed.chunks_created} searchable chunks.`,
        },
      ]);

      await refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload or indexing failed."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function importSample() {
    setWorking(true);
    setError(null);

    try {
      const result = await apiFetch<{
        passages_imported: number;
        chunks_created: number;
        message: string;
      }>("/api/rag/import-huggingface", { method: "POST" });

      await refreshDocuments();

      setMessages((previous) => [
        ...previous,
        {
          id: `hf-${Date.now()}`,
          role: "assistant",
          content: `Hugging Face import finished. Passages imported: ${result.passages_imported}. Searchable chunks created: ${result.chunks_created}.`,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sample import failed.");
    } finally {
      setWorking(false);
    }
  }

  async function handleSend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const question = input.trim();
    if (!question || sending) return;

    const selectedMode = mode;

    setInput("");
    setError(null);
    setSending(true);

    setMessages((previous) => [
      ...previous,
      {
        id: `user-${Date.now()}`,
        role: "user",
        content: question,
      },
    ]);

    try {
      if (selectedMode === "rag") {
        const result = await apiFetch<{
          answer: string;
          sources: Source[];
        }>("/api/rag/chat", {
          method: "POST",
          body: JSON.stringify({ question }),
        });

        setMessages((previous) => [
          ...previous,
          {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            content: result.answer,
            sources: result.sources ?? [],
          },
        ]);
      } else {
        const result = await apiFetch<{
          answer: string;
          tool_calls: ToolCall[];
        }>("/api/rag/agent", {
          method: "POST",
          body: JSON.stringify({ question }),
        });

        setMessages((previous) => [
          ...previous,
          {
            id: `agent-${Date.now()}`,
            role: "assistant",
            content: result.answer,
            toolCalls: result.tool_calls ?? [],
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-9rem)]">
      <Card className="p-4 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm">Knowledge Files</h2>
          <label className="cursor-pointer text-xs font-medium text-blue-600 hover:underline flex items-center gap-1">
            <Paperclip className="h-3.5 w-3.5" />
            {uploading ? "Working..." : "Attach"}
            <input
              type="file"
              accept=".pdf,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={importSample}
          disabled={working || uploading}
        >
          <Database className="h-4 w-4 mr-2" />
          {working ? "Importing..." : "Import Hugging Face sample"}
        </Button>

        <p className="text-xs text-slate-500">
          Upload a PDF, TXT or Markdown file. It will be indexed for semantic search.
        </p>

        {docs.length === 0 ? (
          <p className="text-xs text-slate-500">No documents uploaded yet.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {docs.map((doc) => (
              <li
                key={doc.id}
                className="p-2 rounded border bg-slate-50 truncate"
                title={doc.filename}
              >
                {doc.filename}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="lg:col-span-3 flex flex-col overflow-hidden">
        <div className="p-3 border-b flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm">Expert Assistant</h2>
            <p className="text-xs text-slate-500">
              Select how the assistant should handle your question.
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "rag" ? "default" : "outline"}
              onClick={() => setMode("rag")}
              disabled={sending}
            >
              <Database className="h-4 w-4 mr-1" />
              RAG
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "agent" ? "default" : "outline"}
              onClick={() => setMode("agent")}
              disabled={sending}
            >
              <Brain className="h-4 w-4 mr-1" />
              AI Agent
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.role === "user" ? "justify-end" : ""
              }`}
            >
              <div
                className={`flex flex-col gap-2 max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${
                  message.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                <div className="flex gap-2">
                  {message.role === "assistant" ? (
                    <Bot className="h-4 w-4 mt-0.5 shrink-0" />
                  ) : (
                    <UserIcon className="h-4 w-4 mt-0.5 shrink-0" />
                  )}
                  <span className="whitespace-pre-wrap">
                    {message.content}
                  </span>
                </div>

                {message.sources && message.sources.length > 0 && (
                  <div className="border-t pt-2 text-xs">
                    <p className="font-semibold mb-1">Retrieved sources</p>
                    {message.sources.map((source, index) => (
                      <p
                        key={`${source.filename}-${source.chunk_index}-${index}`}
                      >
                        {source.filename} · chunk {source.chunk_index + 1}
                        {" · similarity "}
                        {source.similarity}
                      </p>
                    ))}
                  </div>
                )}

                {message.toolCalls && message.toolCalls.length > 0 && (
                  <div className="border-t pt-2 text-xs">
                    <p className="font-semibold mb-2">Agent tool execution</p>
                    {message.toolCalls.map((call, index) => (
                      <p key={`${call.tool}-${index}`}>
                        {call.tool} — {call.status}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {mode === "rag"
                ? "Retrieving documents and generating answer..."
                : "AI Agent is processing your request and available tools..."}
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="px-4 py-2 text-xs text-red-600 bg-red-50 border-t"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSend} className="p-3 border-t flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === "rag"
                ? "Ask about your indexed documents..."
                : "Search notes, list events or create a reminder..."
            }
            disabled={sending}
          />
          <Button type="submit" disabled={sending || !input.trim()}>
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}
