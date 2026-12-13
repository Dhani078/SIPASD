import NewLetterModal from './NewLetterModal';
import PrintDisposisiModal from './PrintDisposisiModal';
import DocumentPreview from './DocumentPreview';
import DeleteConfirmModal from './DeleteConfirmModal';
import EditLetterModal from './EditLetterModal';
import HelpModal from './HelpModal';
import { exportExcel } from '@/lib/exportExcel';
import type { UploadProgress } from '@/hooks/useLetterActions';
import type { LetterRecord, DemoUser } from '@/types';

interface Props {
  modal: string;
  selected: LetterRecord | null;
  selectedDoc?: 'letter' | 'disp';
  printLetter: LetterRecord | null;
  editTarget: LetterRecord | null;
  deleteTarget: LetterRecord | null;
  batchTargets: LetterRecord[];
  deleting: boolean;
  page: string;
  toast: { msg: string; ok: boolean } | null;
  setModal: (m: string) => void;
  setSelected: (l: LetterRecord | null) => void;
  setPrintLetter: (l: LetterRecord | null) => void;
  setEditTarget: (l: LetterRecord | null) => void;
  setDeleteTarget: (l: LetterRecord | null) => void;
  setBatchTargets: (b: LetterRecord[]) => void;
  setSelectedIds: (ids: string[]) => void;
  onSaveLetter: (record: Omit<LetterRecord, 'id'>, file?: File, dispFile?: File, onProgress?: (p: UploadProgress) => void) => Promise<void>;
  onUpdateLetter: (id: string, updates: Partial<LetterRecord>, file?: File, dispFile?: File, onProgress?: (p: UploadProgress) => void, explicitTarget?: LetterRecord) => Promise<void>;
  confirmDelete: (trashDrive?: boolean) => Promise<void>;
  confirmBatchDelete: (trashDrive?: boolean) => Promise<void>;
  letters?: LetterRecord[];
  user?: DemoUser;
}

export default function AppModals({
  modal,
  selected,
  selectedDoc = 'letter',
  printLetter,
  editTarget,
  deleteTarget,
  batchTargets,
  deleting,
  page,
  toast,
  setModal,
  setSelected,
  setPrintLetter,
  setEditTarget,
  setDeleteTarget,
  setBatchTargets,
  setSelectedIds,
  onSaveLetter,
  onUpdateLetter,
  confirmDelete,
  confirmBatchDelete,
  letters,
  user,
}: Props) {
  return (
    <>
      {selected && (
        <DocumentPreview
          letter={selected}
          initialDoc={selectedDoc}
          onClose={() => setSelected(null)}
          onPrint={() => { const item = selected; setSelected(null); setPrintLetter(item); }}
          onEdit={() => { const item = selected; setSelected(null); setEditTarget(item); }}
          onDelete={() => { const item = selected; setSelected(null); setDeleteTarget(item); }}
        />
      )}
      {editTarget && (
        <EditLetterModal
          letter={editTarget}
          onClose={() => setEditTarget(null)}
          onSave={onUpdateLetter}
          user={user}
        />
      )}
      {modal === 'new' && (
        <NewLetterModal
          direction={page === 'out' ? 'out' : 'in'}
          onClose={() => setModal('')}
          onSave={onSaveLetter}
          letters={letters}
          user={user}
        />
      )}
      {printLetter && (
        <PrintDisposisiModal
          letter={printLetter}
          onClose={() => setPrintLetter(null)}
          onSaveDisposition={async (updated) => {
            await onUpdateLetter(printLetter.id, { division: updated.division, disposition: updated }, undefined, undefined, undefined, printLetter);
            setPrintLetter({ ...printLetter, division: updated.division, disposition: updated });
          }}
        />
      )}
      {deleteTarget && (
        <DeleteConfirmModal
          letter={deleteTarget}
          deleting={deleting}
          onClose={() => setDeleteTarget(null)}
          onConfirm={(trashDrive) => confirmDelete(trashDrive)}
        />
      )}
      {batchTargets.length > 0 && (
        <DeleteConfirmModal
          letter={batchTargets[0]}
          batch={batchTargets}
          deleting={deleting}
          onBackup={() => void exportExcel(batchTargets)}
          onClose={() => { setBatchTargets([]); setSelectedIds([]); }}
          onConfirm={async (trashDrive) => {
            await confirmBatchDelete(trashDrive);
            setSelectedIds([]);
          }}
        />
      )}
      {['classification', 'sop'].includes(modal) && (
        <HelpModal kind={modal} onClose={() => setModal('')} />
      )}
      {toast && (
        <output className="toast">
          <span className={`toast-icon ${toast.ok ? 'success' : 'error'}`}>{toast.ok ? '✓' : '!'}</span>
          {toast.msg}
        </output>
      )}
    </>
  );
}
