/** Na versão hospedada, links de download não funcionam: usa a capacidade "downloads". */
const claude = (window as any).claude;
if (claude?.use) {
  const blobs = new Map<string, Blob>();
  const criar = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (o: Blob) => { const u = criar(o); blobs.set(u, o); return u; };
  const clicar = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    const data = blobs.get(this.href), filename = this.download;
    if (!data || !filename) return clicar.call(this);
    claude.use('downloads').then((d: any) => d?.save({ filename, data })).catch(() => {});
  };
}
