import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";

export default function SettingsDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="settings-button" type="button" aria-label="Open settings" title="Settings">
          ⚙
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="settings-backdrop">
          <Dialog.Content className="settings-dialog">
            <div className="settings-dialog-header">
              <Dialog.Title className="settings-heading">Settings</Dialog.Title>
              <Dialog.Close asChild>
                <button className="settings-close-button" type="button" aria-label="Close settings">
                  ×
                </button>
              </Dialog.Close>
            </div>
            <Dialog.Description className="settings-description">
              Settings will be available here soon.
            </Dialog.Description>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
