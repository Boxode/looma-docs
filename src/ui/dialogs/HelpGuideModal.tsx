import React from 'react';
import { useDocumentStore } from '@/store';
import { HelpCenter } from './help/HelpCenter';

interface Props {
  onClose: () => void;
}

/** Centro de ayuda: abre la sección elegida (Ayuda, Soporte, Atajos o Aprendizaje). */
export const HelpGuideModal: React.FC<Props> = ({ onClose }) => {
  const section = useDocumentStore((s) => s.helpSection);
  return <HelpCenter section={section} onClose={onClose} />;
};
