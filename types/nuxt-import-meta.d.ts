// [PERBAIKAN AGEN] Nuxt menyuntik `import.meta.dev` saat build/typecheck.
// File deklarasi ini membersihkan error TS2339 saat menjalankan
// `tsc -p tsconfig.test.json` secara mandiri (di luar `nuxi typecheck`).
interface ImportMeta {
  readonly dev: boolean
}
