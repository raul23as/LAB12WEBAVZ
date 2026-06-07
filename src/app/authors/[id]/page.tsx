"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

interface Author {
  id: string;
  name: string;
  bio: string | null;
  birthYear: number | null;
}

interface Book {
  id: string;
  title: string;
  genre: string | null;
  publishedYear: number | null;
  pages: number | null;
  authorId: string;
}

interface AuthorBooksResponse {
  totalBooks: number;
  books: Book[];
}

interface AuthorStats {
  authorId: string;
  authorName: string;
  totalBooks: number;
  firstBook: { title: string; year: number } | null;
  latestBook: { title: string; year: number } | null;
  averagePages: number;
  genres: string[];
  longestBook: { title: string; pages: number } | null;
  shortestBook: { title: string; pages: number } | null;
}

interface AuthorFormState {
  name: string;
  bio: string;
  birthYear: string;
}

interface BookFormState {
  title: string;
  genre: string;
  publishedYear: string;
  pages: string;
}

const emptyBookForm: BookFormState = {
  title: "",
  genre: "",
  publishedYear: "",
  pages: "",
};

function getErrorMessage(value: unknown): string {
  return value instanceof Error ? value.message : "Ocurrio un error inesperado";
}

export default function AuthorDetailPage() {
  const params = useParams<{ id: string }>();
  const authorId = params.id;
  const [author, setAuthor] = useState<Author | null>(null);
  const [stats, setStats] = useState<AuthorStats | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [authorForm, setAuthorForm] = useState<AuthorFormState>({ name: "", bio: "", birthYear: "" });
  const [bookForm, setBookForm] = useState<BookFormState>(emptyBookForm);
  const [editBookForm, setEditBookForm] = useState<BookFormState>(emptyBookForm);
  const [editingAuthor, setEditingAuthor] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [showAddBook, setShowAddBook] = useState(false);
  const [loadingAuthor, setLoadingAuthor] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const hasBooks = useMemo(() => books.length > 0, [books.length]);

  const loadAuthor = useCallback(async (signal?: AbortSignal) => {
    setLoadingAuthor(true);
    setError("");

    try {
      const response = await fetch(`/api/authors/${authorId}`, { signal });
      if (!response.ok) {
        throw new Error("No se pudo cargar el autor");
      }

      const data = await response.json() as Author;
      setAuthor(data);
      setAuthorForm({
        name: data.name,
        bio: data.bio ?? "",
        birthYear: data.birthYear?.toString() ?? "",
      });
    } catch (loadError: unknown) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }

      setError(getErrorMessage(loadError));
    } finally {
      setLoadingAuthor(false);
    }
  }, [authorId]);

  const loadStats = useCallback(async (signal?: AbortSignal) => {
    setLoadingStats(true);

    try {
      const response = await fetch(`/api/authors/${authorId}/stats`, { signal });
      if (!response.ok) {
        throw new Error("No se pudieron cargar las estadisticas");
      }

      const data = await response.json() as AuthorStats;
      setStats(data);
    } catch (loadError: unknown) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }

      setError(getErrorMessage(loadError));
    } finally {
      setLoadingStats(false);
    }
  }, [authorId]);

  const loadBooks = useCallback(async (signal?: AbortSignal) => {
    setLoadingBooks(true);

    try {
      const response = await fetch(`/api/authors/${authorId}/books`, { signal });
      if (!response.ok) {
        throw new Error("No se pudieron cargar los libros");
      }

      const data = await response.json() as AuthorBooksResponse;
      setBooks(data.books);
    } catch (loadError: unknown) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }

      setError(getErrorMessage(loadError));
    } finally {
      setLoadingBooks(false);
    }
  }, [authorId]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadAuthor(), loadStats(), loadBooks()]);
  }, [loadAuthor, loadBooks, loadStats]);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      await Promise.resolve();
      await Promise.all([
        loadAuthor(controller.signal),
        loadStats(controller.signal),
        loadBooks(controller.signal),
      ]);
    };

    void run();

    return () => controller.abort();
  }, [loadAuthor, loadBooks, loadStats]);

  async function updateAuthor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`/api/authors/${authorId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: authorForm.name.trim(),
          bio: authorForm.bio.trim() || null,
          birthYear: authorForm.birthYear || null,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar el autor");
      }

      setMessage("Autor actualizado");
      setEditingAuthor(false);
      await refreshAll();
    } catch (submitError: unknown) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  async function addBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bookForm.title.trim(),
          genre: bookForm.genre.trim() || null,
          publishedYear: bookForm.publishedYear || null,
          pages: bookForm.pages || null,
          authorId,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo agregar el libro");
      }

      setBookForm(emptyBookForm);
      setShowAddBook(false);
      setMessage("Libro agregado");
      await refreshAll();
    } catch (submitError: unknown) {
      setError(getErrorMessage(submitError));
    } finally {
      setSaving(false);
    }
  }

  function startBookEdit(book: Book) {
    setEditingBookId(book.id);
    setEditBookForm({
      title: book.title,
      genre: book.genre ?? "",
      publishedYear: book.publishedYear?.toString() ?? "",
      pages: book.pages?.toString() ?? "",
    });
  }

  async function updateBook(bookId: string) {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`/api/books/${bookId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editBookForm.title.trim(),
          genre: editBookForm.genre.trim() || null,
          publishedYear: editBookForm.publishedYear || null,
          pages: editBookForm.pages || null,
          authorId,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar el libro");
      }

      setEditingBookId(null);
      setMessage("Libro actualizado");
      await refreshAll();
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
    setMessage("");
    setError("");

    try {
      const response = await fetch(`/api/books/${bookId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("No se pudo eliminar el libro");
      }

      setMessage("Libro eliminado");
      await refreshAll();
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-teal-800">Biblioteca</p>
            <h1 className="mt-1 text-3xl font-semibold text-gray-950">{author?.name ?? "Detalle de autor"}</h1>
          </div>
          <nav className="flex gap-2">
            <Link className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white" href="/">Autores</Link>
            <Link className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white" href="/books">Libros</Link>
          </nav>
        </header>

        {error ? <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        {message ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p> : null}

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          {loadingAuthor ? (
            <div className="h-28 animate-pulse rounded-lg bg-slate-200" />
          ) : author ? (
            editingAuthor ? (
              <form className="grid gap-3 md:grid-cols-3" onSubmit={updateAuthor}>
                <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={authorForm.name} onChange={(event) => setAuthorForm((current) => ({ ...current, name: event.target.value }))} />
                <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" type="number" value={authorForm.birthYear} onChange={(event) => setAuthorForm((current) => ({ ...current, birthYear: event.target.value }))} />
                <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={authorForm.bio} onChange={(event) => setAuthorForm((current) => ({ ...current, bio: event.target.value }))} />
                <div className="flex gap-2 md:col-span-3">
                  <button className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={saving} type="submit">Guardar</button>
                  <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium" onClick={() => setEditingAuthor(false)} type="button">Cancelar</button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">{author.name}</h2>
                  <p className="mt-2 text-sm text-slate-600">{author.bio || "Sin biografia registrada"}</p>
                  <p className="mt-2 text-sm text-slate-500">{author.birthYear ? `Nacimiento: ${author.birthYear}` : "Sin año de nacimiento"}</p>
                </div>
                <button className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800" onClick={() => setEditingAuthor(true)} type="button">Editar autor</button>
              </div>
            )
          ) : (
            <p className="text-sm text-slate-500">Autor no encontrado.</p>
          )}
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {loadingStats ? (
            Array.from({ length: 4 }).map((_, index) => <div className="h-32 animate-pulse rounded-lg bg-slate-200" key={index} />)
          ) : stats ? (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total libros</p><p className="mt-2 text-3xl font-semibold">{stats.totalBooks}</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Primer libro</p><p className="mt-2 font-semibold">{stats.firstBook ? `${stats.firstBook.title} (${stats.firstBook.year})` : "Sin datos"}</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Ultimo libro</p><p className="mt-2 font-semibold">{stats.latestBook ? `${stats.latestBook.title} (${stats.latestBook.year})` : "Sin datos"}</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Promedio paginas</p><p className="mt-2 text-3xl font-semibold">{stats.averagePages}</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:col-span-2"><p className="text-sm text-slate-500">Generos</p><div className="mt-3 flex flex-wrap gap-2">{stats.genres.length > 0 ? stats.genres.map((genre) => <span className="rounded-md bg-teal-50 px-2 py-1 text-sm text-teal-700" key={genre}>{genre}</span>) : <span className="text-sm text-slate-500">Sin generos</span>}</div></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Mas largo</p><p className="mt-2 font-semibold">{stats.longestBook ? `${stats.longestBook.title} (${stats.longestBook.pages})` : "Sin datos"}</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Mas corto</p><p className="mt-2 font-semibold">{stats.shortestBook ? `${stats.shortestBook.title} (${stats.shortestBook.pages})` : "Sin datos"}</p></div>
            </>
          ) : null}
        </section>

        {!loadingStats && stats?.totalBooks === 0 ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Este autor todavia no tiene libros.</p>
        ) : null}

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-xl font-semibold">Libros del autor</h2>
            <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800" onClick={() => setShowAddBook((current) => !current)} type="button">Agregar libro</button>
          </div>

          {showAddBook ? (
            <form className="grid gap-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-4" onSubmit={addBook}>
              <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" placeholder="Titulo" value={bookForm.title} onChange={(event) => setBookForm((current) => ({ ...current, title: event.target.value }))} />
              <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" placeholder="Genero" value={bookForm.genre} onChange={(event) => setBookForm((current) => ({ ...current, genre: event.target.value }))} />
              <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" placeholder="Año" type="number" value={bookForm.publishedYear} onChange={(event) => setBookForm((current) => ({ ...current, publishedYear: event.target.value }))} />
              <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950 placeholder:text-gray-600" placeholder="Paginas" type="number" value={bookForm.pages} onChange={(event) => setBookForm((current) => ({ ...current, pages: event.target.value }))} />
              <button className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 md:col-span-4" disabled={saving} type="submit">Guardar libro</button>
            </form>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2">
            {loadingBooks ? (
              Array.from({ length: 4 }).map((_, index) => <div className="h-36 animate-pulse rounded-lg bg-slate-200" key={index} />)
            ) : !hasBooks ? (
              <p className="text-sm text-slate-500">No hay libros registrados para este autor.</p>
            ) : (
              books.map((book) => (
                <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" key={book.id}>
                  {editingBookId === book.id ? (
                    <div className="grid gap-3">
                      <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={editBookForm.title} onChange={(event) => setEditBookForm((current) => ({ ...current, title: event.target.value }))} />
                      <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={editBookForm.genre} onChange={(event) => setEditBookForm((current) => ({ ...current, genre: event.target.value }))} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" type="number" value={editBookForm.publishedYear} onChange={(event) => setEditBookForm((current) => ({ ...current, publishedYear: event.target.value }))} />
                        <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" type="number" value={editBookForm.pages} onChange={(event) => setEditBookForm((current) => ({ ...current, pages: event.target.value }))} />
                      </div>
                      <div className="flex gap-2">
                        <button className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={saving} onClick={() => void updateBook(book.id)} type="button">Guardar</button>
                        <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium" onClick={() => setEditingBookId(null)} type="button">Cancelar</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h3 className="text-lg font-semibold">{book.title}</h3>
                      <div className="mt-3 flex flex-wrap gap-2 text-sm">
                        <span className="rounded-md bg-teal-50 px-2 py-1 text-teal-700">{book.genre || "Sin genero"}</span>
                        <span className="rounded-md bg-slate-100 px-2 py-1">{book.publishedYear || "Sin año"}</span>
                        <span className="rounded-md bg-slate-100 px-2 py-1">{book.pages ? `${book.pages} paginas` : "Sin paginas"}</span>
                      </div>
                      <div className="mt-5 flex gap-2">
                        <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => startBookEdit(book)} type="button">Editar</button>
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
      </div>
    </main>
  );
}
