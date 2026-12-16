interface Window {
  desktop?: {
    nativeCapabilities(): Promise<boolean>;
    nativeActivate(): Promise<string>;
    onNativeStatus(callback: (message: string) => void): () => void;
    nativeStart(): Promise<boolean>;
    nativeFrame(width: number, height: number, pixels: Uint8Array): Promise<boolean>;
    nativeStop(): void;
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
