import { useParams } from 'react-router-dom';
import api from '../services/api';
import FolderCreate from '../components/FolderCreate';
import FileUpload from '../components/FileUpload';
import { useEffect, useState } from 'react';
import BackButton from '../components/BackButton';
import { useLoadingStore } from '../../zustand/store';
import FolderList from '../components/FolderList';
import FileList from '../components/FileList';

const Folders = () => {
  const { folderId } = useParams();
  return <FolderContents key={folderId} folderId={folderId} />;
};

const FolderContents = ({ folderId }) => {
  const { setLoading } = useLoadingStore();
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [showActions, setShowActions] = useState(false);

  const [loadState, setLoadState] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function fetchFolders() {
      try {
        const { data } = await api.get(
          folderId ? `/folders/${folderId}` : '/folders',
          { signal, timeout: 90000 }
        );
        if (signal.aborted) return;
        const contents = folderId ? data : data?.contents;
        if (
          !Array.isArray(contents?.folders) ||
          !Array.isArray(contents?.files)
        ) {
          throw new Error('Invalid folder response');
        }
        setFolders(contents.folders);
        setFiles(contents.files);
        setLoadState('ready');
      } catch {
        if (!signal.aborted) setLoadState('error');
      }
    }
    fetchFolders();
    return () => controller.abort();
  }, [folderId, attempt]);

  if (loadState === 'loading') {
    return (
      <p role="status" className="py-12 text-center text-slate-600">
        Loading files and folders…
      </p>
    );
  }
  if (loadState === 'error') {
    return (
      <div role="alert" className="py-12 text-center">
        <p className="font-medium text-slate-800">
          Couldn’t load your files and folders.
        </p>
        <button
          className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          onClick={() => {
            setLoadState('loading');
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this folder?')) return;
    setLoading(true);
    try {
      await api.delete(`/folders/${id}/delete`);
      setFolders((prev) => prev.filter((f) => f._id !== id));
    } catch (error) {
      console.error(
        'Error deleting folder:',
        error.response?.data || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRename = async (id, currentName) => {
    const newName = window.prompt('Enter new folder name:', currentName);
    if (!newName || newName.trim() === '' || newName === currentName) return;
    setLoading(true);
    try {
      await api.put(`/folders/${id}/rename`, { folder_name: newName });
      setFolders((prev) =>
        prev.map((f) => (f._id === id ? { ...f, folder_name: newName } : f))
      );
    } catch (error) {
      console.error(
        'Error renaming folder:',
        error.response?.data || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFile = async (id) => {
    if (!window.confirm('Are you sure you want to delete this file?')) return;
    setLoading(true);
    try {
      await api.delete(`/files/${id}/delete`);
      setFiles((prev) => prev.filter((f) => f._id !== id));
    } catch (error) {
      console.error(
        'Error deleting file:',
        error.response?.data || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadFile = async (id) => {
    setLoading(true);
    try {
      const response = await api.get(`/files/${id}/download`);
      const link = document.createElement('a');
      link.href = response.data.url;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error(
        'Error downloading file:',
        error.response?.data || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleViewFile = async (id) => {
    setLoading(true);
    try {
      const response = await api.get(`/files/${id}/view`);
      window.open(response.data.url, '_blank');
    } catch (error) {
      console.error(
        'Error viewing file:',
        error.response?.data || error.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-7xl mx-auto">
      <div className="flex justify-between items-center w-full relative z-50">
        {folderId ? (
          <BackButton />
        ) : (
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Home
          </h1>
        )}
        <div className="relative">
          <button
            aria-expanded={showActions}
            onClick={() => setShowActions(!showActions)}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className={`w-5 h-5 transition-transform ${showActions ? 'rotate-45' : ''}`}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
              />
            </svg>
            {showActions ? 'Close Menu' : 'Add New'}
          </button>

          <div
            hidden={!showActions}
            className="absolute top-12 right-0 w-112 max-w-[calc(100vw-2rem)] max-h-[60dvh] overflow-y-auto bg-white p-4 rounded-xl shadow-xl border border-gray-200"
          >
            <FolderCreate
              setCurrFolders={setFolders}
              currFolders={folders}
              parentFolderId={folderId || null}
            />
            <FileUpload
              setCurrFiles={setFiles}
              parentFolderId={folderId || null}
            />
          </div>
        </div>
      </div>

      <FolderList
        folders={folders}
        handleRename={handleRename}
        handleDelete={handleDelete}
      />

      <FileList
        files={files}
        handleDownloadFile={handleDownloadFile}
        handleDeleteFile={handleDeleteFile}
        handleViewFile={handleViewFile}
      />
    </div>
  );
};
export default Folders;
