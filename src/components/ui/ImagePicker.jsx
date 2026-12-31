import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ActionIcon, Button, Group, Loader, Text } from "@mantine/core";
import { IconPhoto, IconUpload, IconX } from "@tabler/icons-react";
import { useT } from "../../i18n/lang";

const DEFAULT_ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

/**
 * Selector de imágenes con <input type="file"> real, soporte Drag & Drop
 * y previsualización local inmediata.
 */
export default function ImagePicker({
  label,
  hint,
  multiple = false,
  accept = DEFAULT_ACCEPT,
  value = null,
  existingPreviewUrl = null,
  disabled = false,
  loading = false,
  buttonLabel,
  onChange,
}) {
  const t = useT();
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const files = useMemo(() => {
    if (!value) return [];
    return Array.isArray(value) ? value.filter(Boolean) : [value];
  }, [value]);

  const previewUrls = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files]
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const emitFiles = (fileList) => {
    const picked = Array.from(fileList || []).filter(
      (f) => f && f.size > 0
    );
    if (picked.length === 0) return;
    if (multiple) {
      onChange?.(picked);
    } else {
      onChange?.(picked[0]);
    }
  };

  const handleInputChange = (event) => {
    const selected = event.currentTarget.files;
    emitFiles(selected);
    // Permite volver a elegir el mismo fichero si hace falta
    event.currentTarget.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    if (disabled || loading) return;
    if (event.dataTransfer?.files?.length) {
      emitFiles(event.dataTransfer.files);
    }
  };

  const handleClear = () => {
    if (inputRef.current) inputRef.current.value = "";
    onChange?.(multiple ? [] : null);
  };

  return (
    <div className="admin-image-picker">
      {label && (
        <label htmlFor={inputId} className="admin-image-picker-label">
          {label}
        </label>
      )}

      <div
        className={`admin-image-dropzone${dragging ? " is-dragging" : ""}${disabled ? " is-disabled" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !loading) setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled || loading}
          onChange={handleInputChange}
          className="admin-image-native-input"
        />

        <Group justify="space-between" gap="sm" wrap="wrap">
          <Group gap="sm" wrap="nowrap">
            {loading ? (
              <Loader size="sm" color="green" />
            ) : (
              <IconPhoto size={20} style={{ color: "var(--accent)", flexShrink: 0 }} />
            )}
            <div>
              <Text size="sm" fw={500}>
                {loading
                  ? t("Subiendo imágenes...")
                  : files.length > 0
                    ? multiple
                      ? `${files.length} ${t("imágenes seleccionadas")}`
                      : files[0].name
                    : hint || t("Arrastra una imagen aquí o pulsa para elegir archivo")}
              </Text>
              <Text size="xs" c="dimmed">
                JPEG, PNG, WebP, AVIF
              </Text>
            </div>
          </Group>

          <Group gap="xs">
            <Button
              type="button"
              size="xs"
              variant="light"
              color="green"
              disabled={disabled || loading}
              leftSection={<IconUpload size={14} />}
              onClick={() => inputRef.current?.click()}
            >
              {buttonLabel || (multiple ? t("Elegir fotos") : t("Seleccionar foto"))}
            </Button>

            {files.length > 0 && !loading && (
              <ActionIcon
                type="button"
                size="sm"
                variant="subtle"
                color="red"
                aria-label={t("Quitar selección")}
                onClick={handleClear}
              >
                <IconX size={14} />
              </ActionIcon>
            )}
          </Group>
        </Group>

        {(previewUrls.length > 0 || (!multiple && existingPreviewUrl)) && (
          <div className="admin-image-preview-strip">
            {previewUrls.length > 0 ? (
              previewUrls.map((url, idx) => (
                <div key={url} className="admin-image-preview-item">
                  <img src={url} alt={files[idx]?.name || "Vista previa"} />
                  <span>{files[idx]?.name}</span>
                </div>
              ))
            ) : (
              <div className="admin-image-preview-item">
                <img src={existingPreviewUrl} alt={t("Foto actual")} />
                <span>{t("Foto actual")}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
