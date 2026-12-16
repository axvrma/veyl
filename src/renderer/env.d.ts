interface Window {
  desktop?: {
    permissions(): Promise<boolean>;
    readPreferences(): Promise<{
      login: boolean;
      background: boolean;
      shortcut: string;
      packaged: boolean;
    } | null>;
    preferences(value: {
      background?: boolean;
      login?: boolean;
      shortcut?: string;
    }): Promise<boolean>;
    metrics(): Promise<{ type: string; cpu: number; memoryKB: number }[]>;
    onAction(callback: (action: string) => void): () => void;
  };
}
