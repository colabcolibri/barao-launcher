import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus, X } from 'lucide-react';
import { getTagPalette, normalizeTags } from '../utils/appFilters';

export function AppFormModal({
  open,
  form,
  existingGroups = [],
  existingTags = [],
  onChange,
  onPickFolder,
  onClose,
  onSubmit,
  messages
}) {
  const [tagDraft, setTagDraft] = useState('');

  useEffect(() => {
    if (open) {
      setTagDraft('');
    }
  }, [open, form.id]);

  if (!open) return null;

  const currentTags = normalizeTags(form.tags);
  const currentLowerSet = new Set(currentTags.map((t) => t.toLowerCase()));
  const availableSuggestions = existingTags.filter(
    (tag) => !currentLowerSet.has(tag.name.toLowerCase())
  );

  function commitTags(rawAddition) {
    const parts = String(rawAddition || '').split(',');
    const merged = normalizeTags([...currentTags, ...parts]);
    onChange({ ...form, tags: merged });
    setTagDraft('');
    return merged;
  }

  function removeTag(tagToRemove) {
    const lower = tagToRemove.toLowerCase();
    onChange({
      ...form,
      tags: currentTags.filter((t) => t.toLowerCase() !== lower)
    });
  }

  function handleTagKeyDown(e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagDraft.trim()) {
        commitTags(tagDraft);
      }
    } else if (e.key === 'Backspace' && !tagDraft && currentTags.length > 0) {
      removeTag(currentTags[currentTags.length - 1]);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const finalTags = tagDraft.trim()
      ? normalizeTags([...currentTags, ...tagDraft.split(',')])
      : currentTags;
    setTagDraft('');
    onSubmit(e, finalTags);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleFormSubmit}
        className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">
            {form.id ? messages.form.editTitle : messages.form.createTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block text-slate-300">{messages.form.nameLabel}</label>
            <input
              required
              value={form.name}
              onChange={(e) => onChange({ ...form, name: e.target.value })}
              placeholder={messages.form.namePlaceholder}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-slate-300">{messages.form.groupLabel}</label>
            <input
              list="barao-groups-list"
              value={form.group || ''}
              onChange={(e) => onChange({ ...form, group: e.target.value })}
              placeholder={messages.form.groupPlaceholder}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 outline-none focus:border-emerald-500"
            />
            <datalist id="barao-groups-list">
              {existingGroups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">{messages.form.tagsLabel}</label>
            <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 focus-within:border-emerald-500">
              {currentTags.map((tag) => {
                const palette = getTagPalette(tag);
                return (
                  <span
                    key={tag.toLowerCase()}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${palette.badge}`}
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                );
              })}
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={handleTagKeyDown}
                onBlur={() => {
                  if (tagDraft.trim()) commitTags(tagDraft);
                }}
                placeholder={currentTags.length === 0 ? messages.form.tagsPlaceholder : ''}
                className="min-w-28 flex-1 bg-transparent py-0.5 text-slate-100 placeholder:text-slate-500 outline-none"
              />
            </div>

            {availableSuggestions.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] text-slate-500">
                  {messages.form.tagsSuggestions}
                </span>
                {availableSuggestions.map((tag) => (
                  <button
                    key={tag.key}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...form,
                        tags: normalizeTags([...currentTags, tag.name])
                      })
                    }
                    className="inline-flex items-center gap-0.5 rounded-md border border-slate-800 bg-slate-950 px-1.5 py-0.5 text-[11px] text-slate-400 hover:border-slate-700 hover:text-slate-200 cursor-pointer"
                  >
                    <Plus className="size-2.5" /> #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-slate-300">{messages.form.cwdLabel}</label>
            <div className="flex gap-1.5">
              <input
                required
                value={form.cwd}
                onChange={(e) => onChange({ ...form, cwd: e.target.value })}
                placeholder={messages.form.cwdPlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={onPickFolder}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                <FolderOpen className="size-3.5" /> {messages.actions.chooseFolder}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="mb-1 block text-slate-300">{messages.form.commandLabel}</label>
              <input
                required
                value={form.command}
                onChange={(e) => onChange({ ...form, command: e.target.value })}
                placeholder={messages.form.commandPlaceholder}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-300">{messages.form.portLabel}</label>
              <input
                type="number"
                value={form.port}
                onChange={(e) => onChange({ ...form, port: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-300">{messages.form.urlLabel}</label>
            <input
              value={form.url}
              onChange={(e) => onChange({ ...form, url: e.target.value })}
              placeholder={messages.form.urlPlaceholder}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 outline-none focus:border-emerald-500"
            />
          </div>

          <label className="flex items-center gap-2 pt-1 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoOpen}
              onChange={(e) => onChange({ ...form, autoOpen: e.target.checked })}
              className="rounded border-slate-700"
            />
            {messages.form.autoOpenLabel}
          </label>
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoStart}
              onChange={(e) => onChange({ ...form, autoStart: e.target.checked })}
              className="rounded border-slate-700"
            />
            {messages.form.autoStartLabel}
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {messages.form.cancel}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            {messages.form.save}
          </button>
        </div>
      </form>
    </div>
  );
}
