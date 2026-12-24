import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './styles.css';

// the canvas draws text too, so ask for its fonts early
for (const f of ["700 17px 'Grandstander'", "700 17px 'Kuaile Set'"]) void document.fonts.load(f, 'A蚊').catch(() => undefined);

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
