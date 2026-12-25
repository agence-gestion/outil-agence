export function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  // Laisse au téléphone le temps de lire le fichier avant de libérer la mémoire.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
