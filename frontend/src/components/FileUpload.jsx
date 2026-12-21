import { useRef, useState } from 'react';
import { limitUpload } from '../services/uploadQueue';
import api from '../services/api';

export default function FileUpload({ setCurrFiles, parentFolderId }) {
  const nextId = useRef(0);
  const [uploads, setUploads] = useState([]);
  const [dragging, setDragging] = useState(false);

  function update(id, changes) {
    setUploads((items) =>
      items.map((item) => (item.id === id ? { ...item, ...changes } : item))
    );
  }

  function dismiss(id) {
    setUploads((items) => items.filter((item) => item.id !== id));
  }

  async function upload({ id, file, controller }) {
    const { signal } = controller;
    if (signal.aborted) return;
    update(id, { status: 'Uploading' });
    const form = new FormData();
    form.append('ufile', file);
    try {
      const { data } = await api.post(
        `/files/${parentFolderId || 'home'}/upload`,
        form,
        {
          signal,
          onUploadProgress({ loaded, total }) {
            if (total)
              update(id, { progress: Math.floor((100 * loaded) / total) });
          },
        }
      );
      setCurrFiles((files) => [...files, ...data.files]);
      update(id, { status: 'Complete', progress: 100 });
      setTimeout(() => dismiss(id), 2000);
    } catch (error) {
      if (signal.aborted) return;
      const message = error.response?.data?.error;
      update(id, {
        status: 'Failed',
        error:
          typeof message === 'string'
            ? message
            : 'Upload failed. Please try again.',
      });
    }
  }

  function enqueue(files) {
    const items = Array.from(files, (file) => ({
      file,
      controller: new AbortController(),
      id: nextId.current++,
      progress: 0,
      status: 'Queued',
    }));
    setUploads((prev) => [...prev, ...items]);
    items.forEach((item) => limitUpload(upload, item));
  }

  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          enqueue(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed p-5 text-sm focus-within:ring-2 focus-within:ring-blue-500 hover:bg-blue-50 ${dragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}
      >
        <input
          type="file"
          multiple
          className="sr-only"
          onChange={(event) => {
            enqueue(event.target.files);
            event.target.value = '';
          }}
        />
        <svg
          aria-hidden="true"
          className="mb-2 size-6 text-blue-600"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
        </svg>
        <span className="font-semibold text-blue-700">Choose files</span>
        <span className="text-slate-600">or drag and drop here</span>
      </label>
      <ul aria-live="polite">
        {uploads.map(({ id, file, status, progress, error, controller }) => {
          const active = status === 'Uploading' || status === 'Queued';
          return (
            <li
              key={id}
              className="mt-3 rounded-lg border border-slate-200 p-3 text-sm"
            >
              <div className="flex items-center gap-3">
                <span className="flex-1 truncate font-medium" title={file.name}>
                  {file.name}
                </span>
                {error && (
                  <button
                    className="font-semibold text-blue-700"
                    onClick={() => {
                      dismiss(id);
                      enqueue([file]);
                    }}
                  >
                    Retry
                  </button>
                )}
                <button
                  className="text-slate-600 hover:text-slate-900"
                  onClick={() => {
                    if (active) controller.abort();
                    dismiss(id);
                  }}
                >
                  {active ? 'Cancel' : 'Dismiss'}
                </button>
              </div>
              <p className={error ? 'text-red-700' : 'text-slate-600'}>
                {error ||
                  (status === 'Uploading'
                    ? progress === 100
                      ? 'Saving…'
                      : `Uploading ${progress}%`
                    : status)}
              </p>
              {active && (
                <progress
                  aria-label={file.name}
                  className="block mt-2 h-1.5 w-full accent-blue-600"
                  value={progress}
                  max={100}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
