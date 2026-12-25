/** Partie utilisée de l'API Web Speech, encore absente des types standards. */
interface NativeRecognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => NativeRecognition;
    webkitSpeechRecognition?: new () => NativeRecognition;
  }
}

interface Handlers {
  onText: (text: string) => void;
  onError: (code: string) => void;
  onEnd: (text: string) => void;
}

export interface Recognition {
  /** Termine l'écoute et garde ce qui a été dit. */
  stop: () => void;
  /** Coupe l'écoute sans rien renvoyer. */
  cancel: () => void;
}

export function createRecognition({ onText, onError, onEnd }: Handlers): Recognition | null {
  const Native = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Native) {
    onError('unsupported');
    return null;
  }
  const native = new Native();
  let text = '';
  native.lang = 'fr-FR';
  native.interimResults = true;
  native.onresult = ({ results }) => {
    text = Array.from(results, (result) => result[0]?.transcript ?? '').join(' ');
    onText(text);
  };
  native.onerror = ({ error }) => onError(error);
  native.onend = () => onEnd(text);
  native.start();
  return {
    stop: () => native.stop(),
    cancel: () => {
      native.onresult = null;
      native.onerror = null;
      native.onend = null;
      native.abort();
    },
  };
}
