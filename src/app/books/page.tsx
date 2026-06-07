"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type SortBy = "title" | "publishedYear" | "createdAt";
type SortOrder = "asc" | "desc";

interface Author {
  id: string;
  name: string;
}

interface Book {
  id: string;
  title: string;
  description: string | null;
  isbn: string | null;
  publishedYear: number | null;
  genre: string | null;
  pages: number | null;
  authorId: string;
  author: Author;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

interface SearchResponse {
  data: Book[];
  pagination: Pagination;
}

interface BookFormState {
  title: string;
  genre: string;
  publishedYear: string;
  pages: string;
  authorId: string;
}

const emptyBookForm: BookFormState = {
  title: "",
  genre: "",
  publishedYear: "",
  pages: "",
  authorId: "",
};

function getErrorMessage(value: unknown): string {
  return value instanceof Error ? value.message : "Ocurrio un error inesperado";
}

export default function BooksPage() {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [form, setForm] = useState<BookFormState>(emptyBookForm);
  const [editForm, setEditForm] = useState<BookFormState>(emptyBookForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [genre, setGenre] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("createdAt");
  const [order, setOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const genres = useMemo(() => {
    return Array.from(new Set(books.map((book) => book.genre).filter((item): item is string => Boolean(item))));
  }, [books]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchText);
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAuthors() {
      try {
        const response = await fetch("/api/authors", { signal: controller.signal });
        if (!response.ok) {
          throw new Error("No se pudieron cargar los autores");
        }

        const data = await response.json() as Author[];
        setAuthors(data);
      } catch (loadError: unknown) {
        if (loadError instanceof DOMException && loadError.name === "AbortError") {
          return;
        }

        setError(getErrorMessage(loadError));
      }
    }

    void loadAuthors();
    return () => controller.abort();
  }, []);

  const loadBooks = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: page.toString(),
      limit: "10",
      sortBy,
      order,
    });

    if (debouncedSearch) params.set("search", debouncedSearch);
    if (genre) params.set("genre", genre);
    if (authorName) params.set("authorName", authorName);

    try {
      const response = await fetch(`/api/books/search?${params.toString()}`, { signal });
      if (!response.ok) {
        throw new Error("No se pudieron cargar los libros");
      }

      const data = await response.json() as SearchResponse;
      setBooks(data.data);
      setPagination(data.pagination);
    } catch (loadError: unknown) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }

      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [authorName, debouncedSearch, genre, order, page, sortBy]);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      await Promise.resolve();
      await loadBooks(controller.signal);
    };

    void run();

    return () => controller.abort();
  }, [loadBooks]);

  async function submitBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          genre: form.genre.trim() || null,
          publishedYear: form.publishedYear || null,
          pages: form.pages || null,
          authorId: form.authorId,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo crear el libro");
      }

      setForm(emptyBookForm);
      setMessage("Libro creado correctamente");
      await loadBooks();
    } catch (submitError: unknown) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(book: Book) {
    setEditingId(book.id);
    setEditForm({
      title: book.title,
      genre: book.genre ?? "",
      publishedYear: book.publishedYear?.toString() ?? "",
      pages: book.pages?.toString() ?? "",
      authorId: book.authorId,
    });
  }

  async function updateBook(bookId: string) {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/books/${bookId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editForm.title.trim(),
          genre: editForm.genre.trim() || null,
          publishedYear: editForm.publishedYear || null,
          pages: editForm.pages || null,
          authorId: editForm.authorId,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar el libro");
      }

      setEditingId(null);
      setMessage("Libro actualizado");
      await loadBooks();
    } catch (submitError: unknown) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  async function deleteBook(bookId: string) {
    if (!window.confirm("Eliminar este libro?")) {
      return;
    }

    setDeletingId(bookId);
    setError("");

    try {
      const response = await fetch(`/api/books/${bookId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("No se pudo eliminar el libro");
      }

      setMessage("Libro eliminado");
      await loadBooks();
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeletingId(null);
    }
  }

  function clearFilters() {
    setSearchText("");
    setDebouncedSearch("");
    setGenre("");
    setAuthorName("");
    setSortBy("createdAt");
    setOrder("desc");
    setPage(1);
  }

  function goToPage(nextPage: number) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const pageNumbers = Array.from({ length: pagination.totalPages }, (_, index) => index + 1).slice(
    Math.max(0, page - 3),
    Math.max(0, page - 3) + 5
  );

  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-teal-800">Biblioteca</p>
            <h1 className="mt-1 text-3xl font-semibold text-gray-950">Busqueda de libros</h1>
          </div>
          <nav className="flex gap-2">
            <Link className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white" href="/">Autores</Link>
            <Link className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800" href="/books">Libros</Link>
          </nav>
        </header>

        {error ? <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p> : null}

        <form className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-5" onSubmit={submitBook}>
          <label className="text-sm font-semibold text-gray-950">
            Titulo
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
          </label>
          <label className="text-sm font-semibold text-gray-950">
            Genero
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" value={form.genre} onChange={(event) => setForm((current) => ({ ...current, genre: event.target.value }))} />
          </label>
          <label className="text-sm font-semibold text-gray-950">
            Año
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" type="number" value={form.publishedYear} onChange={(event) => setForm((current) => ({ ...current, publishedYear: event.target.value }))} />
          </label>
          <label className="text-sm font-semibold text-gray-950">
            Paginas
            <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" type="number" value={form.pages} onChange={(event) => setForm((current) => ({ ...current, pages: event.target.value }))} />
          </label>
          <label className="text-sm font-semibold text-gray-950">
            Autor
            <select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={form.authorId} onChange={(event) => setForm((current) => ({ ...current, authorId: event.target.value }))}>
              <option value="">Seleccionar</option>
              {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
            </select>
          </label>
          <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 md:col-span-5" disabled={saving} type="submit">
            {saving ? "Guardando..." : "Crear libro"}
          </button>
        </form>

        <section className="grid gap-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-6">
          <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600 md:col-span-2" placeholder="Buscar por titulo" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          <select className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={genre} onChange={(event) => { setGenre(event.target.value); setPage(1); }}>
            <option value="">Todos los generos</option>
            {genres.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={authorName} onChange={(event) => { setAuthorName(event.target.value); setPage(1); }}>
            <option value="">Todos los autores</option>
            {authors.map((author) => <option key={author.id} value={author.name}>{author.name}</option>)}
          </select>
          <select className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={sortBy} onChange={(event) => { setSortBy(event.target.value as SortBy); setPage(1); }}>
            <option value="createdAt">Creacion</option>
            <option value="title">Titulo</option>
            <option value="publishedYear">Año</option>
          </select>
          <select className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={order} onChange={(event) => { setOrder(event.target.value as SortOrder); setPage(1); }}>
            <option value="desc">Desc</option>
            <option value="asc">Asc</option>
          </select>
          <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-gray-950 hover:bg-slate-50 md:col-span-6" onClick={clearFilters} type="button">Limpiar filtros</button>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-600">{pagination.total} resultados encontrados</p>
            {loading ? <p className="text-sm text-teal-700">Buscando...</p> : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {loading && books.length === 0 ? (
              Array.from({ length: 4 }).map((_, index) => <div className="h-40 animate-pulse rounded-lg bg-slate-200" key={index} />)
            ) : books.length === 0 ? (
              <p className="text-sm text-slate-500">No hay libros para mostrar.</p>
            ) : (
              books.map((book) => (
                <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" key={book.id}>
                  {editingId === book.id ? (
                    <div className="grid gap-3">
                      <input className="rounded-md border border-slate-300 px-3 py-2" value={editForm.title} onChange={(event) => setEditForm((current) => ({ ...current, title: event.target.value }))} />
                      <input className="rounded-md border border-slate-300 px-3 py-2" value={editForm.genre} onChange={(event) => setEditForm((current) => ({ ...current, genre: event.target.value }))} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input className="rounded-md border border-slate-300 px-3 py-2" type="number" value={editForm.publishedYear} onChange={(event) => setEditForm((current) => ({ ...current, publishedYear: event.target.value }))} />
                        <input className="rounded-md border border-slate-300 px-3 py-2" type="number" value={editForm.pages} onChange={(event) => setEditForm((current) => ({ ...current, pages: event.target.value }))} />
                      </div>
                      <select className="rounded-md border border-slate-300 px-3 py-2" value={editForm.authorId} onChange={(event) => setEditForm((current) => ({ ...current, authorId: event.target.value }))}>
                        {authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
                      </select>
                      <div className="flex gap-2">
                        <button className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={saving} onClick={() => void updateBook(book.id)} type="button">Guardar</button>
                        <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium" onClick={() => setEditingId(null)} type="button">Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-lg font-semibold">{book.title}</h2>
                      <p className="mt-1 text-sm text-slate-500">Autor: {book.author.name}</p>
                      <div className="mt-4 flex flex-wrap gap-2 text-sm">
                        <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-700">{book.genre || "Sin genero"}</span>
                        <span className="rounded-md bg-slate-100 px-2 py-1">{book.publishedYear || "Sin año"}</span>
                        <span className="rounded-md bg-slate-100 px-2 py-1">{book.pages ? `${book.pages} paginas` : "Sin paginas"}</span>
                      </div>
                      <div className="mt-5 flex gap-2">
                        <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => startEdit(book)} type="button">Editar</button>
                        <button className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60" disabled={deletingId === book.id} onClick={() => void deleteBook(book.id)} type="button">
                          {deletingId === book.id ? "Eliminando..." : "Eliminar"}
                        </button>
                      </div>
                    </>
                  )}
                </article>
              ))
            )}
          </div>
        </section>

        <footer className="flex flex-col items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row">
          <p className="text-sm text-slate-600">Página {pagination.totalPages === 0 ? 0 : pagination.page} de {pagination.totalPages}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!pagination.hasPrev} onClick={() => goToPage(page - 1)} type="button">Anterior</button>
            {pageNumbers.map((item) => (
              <button className={`rounded-md px-3 py-2 text-sm ${item === page ? "bg-slate-950 text-white" : "border border-slate-300"}`} key={item} onClick={() => goToPage(item)} type="button">{item}</button>
            ))}
            <button className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!pagination.hasNext} onClick={() => goToPage(page + 1)} type="button">Siguiente</button>
          </div>
        </footer>
      </div>
    </main>
  );
}
