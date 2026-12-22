import React, { useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { MailMergeRecord } from '@/modules/document/types';
import { Users, Plus, Trash as Trash2, UploadSimple as Upload } from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';

interface Props {
  onClose: () => void;
}

export const MailMergeRecipientsModal: React.FC<Props> = ({ onClose }) => {
  const { mailMergeRecords, setMailMergeRecords } = useDocumentStore();
  const [newRec, setNewRec] = useState<MailMergeRecord>({
    Nombre: '',
    Empresa: '',
    Cargo: '',
    Direccion: '',
    Ciudad: '',
    Email: '',
  });
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRec.Nombre.trim()) {
      useToastStore.getState().showToast({
        type: 'warning',
        title: 'Nombre requerido',
        description: 'Introduce al menos el nombre del destinatario.',
      });
      return;
    }
    setMailMergeRecords([...mailMergeRecords, newRec]);
    setNewRec({
      Nombre: '',
      Empresa: '',
      Cargo: '',
      Direccion: '',
      Ciudad: '',
      Email: '',
    });
    setShowAddForm(false);
  };

  const handleDeleteRecipient = (index: number) => {
    setMailMergeRecords(mailMergeRecords.filter((_, i) => i !== index));
  };

  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        useToastStore.getState().showToast({
          type: 'warning',
          title: 'CSV incompleto',
          description: 'El archivo CSV debe tener una fila de encabezados y al menos una de datos.',
        });
        return;
      }

      const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      const parsedRecords: MailMergeRecord[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
        const record: Record<string, string> = {};
        headers.forEach((hdr, idx) => {
          record[hdr] = values[idx] || '';
        });
        if (record.Nombre || values[0]) {
          parsedRecords.push({
            Nombre: record.Nombre || values[0] || 'Destinatario',
            Empresa: record.Empresa || values[1] || '',
            Cargo: record.Cargo || values[2] || '',
            Direccion: record.Direccion || values[3] || '',
            Ciudad: record.Ciudad || values[4] || '',
            Email: record.Email || values[5] || '',
          });
        }
      }

      if (parsedRecords.length > 0) {
        setMailMergeRecords(parsedRecords);
        useToastStore.getState().showToast({
          type: 'success',
          title: 'Destinatarios importados',
          description: `Se cargaron ${parsedRecords.length} registros desde el CSV.`,
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <ModalShell
      title="Destinatarios de Combinación de Correspondencia"
      subtitle="Administra los registros que alimentan los campos combinados del documento"
      icon={<Users weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-3xl"
      onClose={onClose}
      footer={
        <>
          <span className="text-[11px] text-slate-500">
            Total: <strong className="text-slate-700">{mailMergeRecords.length}</strong> destinatarios activos
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 looma-docs-gradient text-white rounded-lg font-medium hover:brightness-110 transition-all cursor-pointer shadow-sm"
          >
            Aceptar
          </button>
        </>
      }
    >
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-slate-600 text-xs">
            Estos registros se utilizan para combinar automáticamente campos como{' '}
            <code className="bg-slate-100 text-[#2F6BFF] px-1.5 py-0.5 rounded font-semibold">«Nombre»</code>,{' '}
            <code className="bg-slate-100 text-[#2F6BFF] px-1.5 py-0.5 rounded font-semibold">«Empresa»</code>, etc.
          </p>
          <div className="flex items-center space-x-2">
            <label className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 cursor-pointer font-medium transition-colors">
              <Upload className="w-3.5 h-3.5 looma-icon" />
              <span>Importar CSV</span>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleImportCSV}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center space-x-1.5 px-3 py-1.5 looma-docs-gradient hover:brightness-110 text-white rounded-lg font-medium shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo destinatario</span>
            </button>
          </div>
        </div>

        {/* Formulario para agregar */}
        {showAddForm && (
          <form
            onSubmit={handleAddRecipient}
            className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-3 gap-2.5 animate-dropdown"
          >
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Laura Sánchez"
                value={newRec.Nombre}
                onChange={(e) => setNewRec({ ...newRec, Nombre: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Empresa
              </label>
              <input
                type="text"
                placeholder="Ej: Innova Tech"
                value={newRec.Empresa}
                onChange={(e) => setNewRec({ ...newRec, Empresa: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Cargo
              </label>
              <input
                type="text"
                placeholder="Ej: Directora Comercial"
                value={newRec.Cargo}
                onChange={(e) => setNewRec({ ...newRec, Cargo: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Dirección
              </label>
              <input
                type="text"
                placeholder="Ej: Insurgentes Sur 800"
                value={newRec.Direccion}
                onChange={(e) => setNewRec({ ...newRec, Direccion: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Ciudad
              </label>
              <input
                type="text"
                placeholder="Ej: Guadalajara"
                value={newRec.Ciudad}
                onChange={(e) => setNewRec({ ...newRec, Ciudad: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Correo Electrónico
              </label>
              <input
                type="email"
                placeholder="Ej: laura@innovatech.com"
                value={newRec.Email}
                onChange={(e) => setNewRec({ ...newRec, Email: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[#2F6BFF]"
              />
            </div>
            <div className="col-span-3 flex justify-end space-x-2 pt-2 border-t border-slate-200/70">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-slate-700 font-medium cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 looma-docs-gradient text-white rounded-lg font-medium hover:brightness-110 transition-all cursor-pointer"
              >
                Guardar Destinatario
              </button>
            </div>
          </form>
        )}

        {/* Tabla de Registros */}
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[11px] font-semibold">
                <th className="p-2.5 border-r border-slate-200 w-10 text-center">#</th>
                <th className="p-2.5 border-r border-slate-200">Nombre</th>
                <th className="p-2.5 border-r border-slate-200">Empresa</th>
                <th className="p-2.5 border-r border-slate-200">Cargo</th>
                <th className="p-2.5 border-r border-slate-200">Ciudad</th>
                <th className="p-2.5 border-r border-slate-200">Email</th>
                <th className="p-2.5 text-center w-14">Acción</th>
              </tr>
            </thead>
            <tbody>
              {mailMergeRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500">
                    No hay destinatarios registrados. Haz clic en «Nuevo destinatario» o «Importar CSV».
                  </td>
                </tr>
              ) : (
                mailMergeRecords.map((r, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50 text-[11px] transition-colors"
                  >
                    <td className="p-2.5 border-r border-slate-200 text-center font-medium text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="p-2.5 border-r border-slate-200 font-semibold text-slate-800">
                      {r.Nombre}
                    </td>
                    <td className="p-2.5 border-r border-slate-200">{r.Empresa || '—'}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.Cargo || '—'}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.Ciudad || '—'}</td>
                    <td className="p-2.5 border-r border-slate-200 text-[#2F6BFF]">
                      {r.Email || '—'}
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteRecipient(idx)}
                        title="Eliminar registro"
                        className="p-1.5 hover:bg-rose-500/10 text-rose-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
};
