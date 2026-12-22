import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { HelpCenter } from './HelpCenter';

interface Props {
  onClose: () => void;
}

/** Centro de ayuda: abre la sección elegida (Ayuda, Soporte, Atajos o Aprendizaje). */
export const HelpGuideModal: React.FC<Props> = ({ onClose }) => {
  const section = useDocumentStore((s) => s.helpSection);
  return <HelpCenter section={section} onClose={onClose} />;
};
