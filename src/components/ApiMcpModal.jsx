import React, { useState } from 'react';
import { Copy, Check, Plug, X } from 'lucide-react';
import { toast } from 'sonner';

const MCP_ENDPOINT = 'http://127.0.0.1:47333/mcp';
const API_BASE = 'http://127.0.0.1:47333';

const MCP_CONFIG_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      'barao-launcher': {
        url: MCP_ENDPOINT
      }
    }
  },
  null,
  2
);

const CURL_SNIPPET = `curl -s ${API_BASE}/api/apps`;

const MCP_TOOLS = [
  'list_apps',
  'upsert_app',
  'reorder_apps',
  'delete_app',
  'start_app',
  'stop_app',
  'start_group',
  'stop_group',
  'start_tag',
  'stop_tag',
  'discover_services',
  'get_app_logs',
  'get_keep_awake',
  'set_keep_awake'
];

const REST_ENDPOINTS = [
  { method: 'GET', path: '/health' },
  { method: 'GET', path: '/api/apps' },
  { method: 'POST', path: '/api/apps' },
  { method: 'POST', path: '/api/apps/reorder' },
  { method: 'PUT', path: '/api/apps/:id' },
  { method: 'DELETE', path: '/api/apps/:id' },
  { method: 'POST', path: '/api/apps/:id/start' },
  { method: 'POST', path: '/api/apps/:id/stop' },
  { method: 'POST', path: '/api/groups/start' },
  { method: 'POST', path: '/api/groups/stop' },
  { method: 'POST', path: '/api/tags/start' },
  { method: 'POST', path: '/api/tags/stop' },
  { method: 'GET', path: '/api/radar' },
  { method: 'GET', path: '/api/keep-awake' },
  { method: 'POST', path: '/api/keep-awake' }
];

function CopyButton({ value, label, copiedLabel }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(copiedLabel);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
    >
      {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
      {label}
    </button>
  );
}

export function ApiMcpModal({ open, onClose, messages }) {
  const [tab, setTab] = useState('mcp');
  if (!open) return null;

  const am = messages.apiModal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plug className="size-4 text-emerald-400" />
            <h3 className="text-sm font-semibold">{am.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="size-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400">{am.subtitle}</p>

        <div className="flex gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab('mcp')}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              tab === 'mcp' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {am.tabMcp}
          </button>
          <button
            type="button"
            onClick={() => setTab('rest')}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
              tab === 'rest' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {am.tabRest}
          </button>
        </div>

        {tab === 'mcp' ? (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <div>
                <div className="text-xs text-slate-400">{am.endpointLabel}</div>
                <code className="font-mono text-emerald-400">{MCP_ENDPOINT}</code>
              </div>
              <CopyButton value={MCP_ENDPOINT} label={am.copy} copiedLabel={am.copied} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-slate-300">{am.mcpConfigLabel}</span>
                <CopyButton value={MCP_CONFIG_SNIPPET} label={am.copy} copiedLabel={am.copied} />
              </div>
              <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200">
                {MCP_CONFIG_SNIPPET}
              </pre>
            </div>

            <div>
              <div className="mb-1.5 text-slate-300">{am.toolsLabel}</div>
              <div className="flex flex-wrap gap-1.5">
                {MCP_TOOLS.map((tool) => (
                  <code
                    key={tool}
                    className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-xs text-slate-300"
                  >
                    {tool}
                  </code>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
              <div>
                <div className="text-xs text-slate-400">{am.baseUrlLabel}</div>
                <code className="font-mono text-emerald-400">{API_BASE}</code>
              </div>
              <CopyButton value={API_BASE} label={am.copy} copiedLabel={am.copied} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-slate-300">{am.curlExampleLabel}</span>
                <CopyButton value={CURL_SNIPPET} label={am.copy} copiedLabel={am.copied} />
              </div>
              <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200">
                {CURL_SNIPPET}
              </pre>
            </div>

            <div>
              <div className="mb-1.5 text-slate-300">{am.routesLabel}</div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {REST_ENDPOINTS.map((ep) => (
                  <div
                    key={`${ep.method}-${ep.path}`}
                    className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1.5 font-mono text-xs"
                  >
                    <span className="font-semibold text-emerald-400">{ep.method}</span>
                    <span className="text-slate-300">{ep.path}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-800 pt-3">
          <span className="text-xs text-slate-500">{am.localOnlyNote}</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {am.close}
          </button>
        </div>
      </div>
    </div>
  );
}
