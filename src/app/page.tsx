"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

interface Book {
  id: string;
  title: string;
  genre: string | null;
}

interface Author {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  birthYear: number | null;
  books: Book[];
  _count?: {
    books: number;
  };
}

interface AuthorFormState {
  name: string;
  bio: string;
  birthYear: string;
}

const emptyAuthorForm: AuthorFormState = {
  name: "",
  bio: "",
  birthYear: "",
};

function getErrorMessage(value: unknown): string {
  if (value instanceof Error) {
    return value.message;
  }

  return "Ocurrio un error inesperado";
}

export default function Home() {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AuthorFormState>(emptyAuthorForm);
  const [editForm, setEditForm] = useState<AuthorFormState>(emptyAuthorForm);
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");

  const genres = useMemo(() => {
    return Array.from(new Set(books.map((book) => book.genre).filter((genre): genre is string => Boolean(genre))));
  }, [books]);

  const loadDashboard = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError("");

    try {
      const [authorsResponse, booksResponse] = await Promise.all([
        fetch("/api/authors", { signal }),
        fetch("/api/books", { signal }),
      ]);

      if (!authorsResponse.ok || !booksResponse.ok) {
        throw new Error("No se pudo cargar el dashboard");
      }

      const authorsData = await authorsResponse.json() as Author[];
      const booksData = await booksResponse.json() as Book[];

      setAuthors(authorsData);
      setBooks(booksData);
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setLoadError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const run = async () => {
      await Promise.resolve();
      await loadDashboard(controller.signal);
    };

    void run();

    return () => controller.abort();
  }, [loadDashboard]);

  async function createAuthor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setMessage("");

    if (!form.name.trim()) {
      setFormError("El nombre es requerido");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/authors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          bio: form.bio.trim() || null,
          birthYear: form.birthYear || null,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo crear el autor");
      }

      setForm(emptyAuthorForm);
      setMessage("Autor creado correctamente");
      await loadDashboard();
    } catch (error: unknown) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function startEdit(author: Author) {
    setEditingId(author.id);
    setEditForm({
      name: author.name,
      bio: author.bio ?? "",
      birthYear: author.birthYear?.toString() ?? "",
    });
    setMessage("");
  }

  async function updateAuthor(authorId: string) {
    setMessage("");

    if (!editForm.name.trim()) {
      setFormError("El nombre es requerido");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`/api/authors/${authorId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name.trim(),
          bio: editForm.bio.trim() || null,
          birthYear: editForm.birthYear || null,
        }),
      });

      if (!response.ok) {
        throw new Error("No se pudo actualizar el autor");
      }

      setEditingId(null);
      setMessage("Autor actualizado");
      await loadDashboard();
    } catch (error: unknown) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteAuthor(authorId: string) {
    if (!window.confirm("Eliminar este autor tambien eliminara sus libros. Continuar?")) {
      return;
    }

    setDeletingId(authorId);
    setMessage("");

    try {
      const response = await fetch(`/api/authors/${authorId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("No se pudo eliminar el autor");
      }

      setMessage("Autor eliminado");
      await loadDashboard();
    } catch (error: unknown) {
      setFormError(getErrorMessage(error));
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
            <h1 className="mt-1 text-3xl font-semibold text-gray-950">Dashboard principal</h1>
          </div>
          <nav className="flex gap-2">
            <Link className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800" href="/">
              Autores
            </Link>
            <Link className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-white" href="/books">
              Libros
            </Link>
          </nav>
        </header>

        {loadError ? <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</p> : null}
        {message ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p> : null}

        <section className="grid gap-4 sm:grid-cols-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div className="h-28 animate-pulse rounded-lg bg-slate-200" key={index} />
            ))
          ) : (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-950">Autores</p>
                <p className="mt-2 text-3xl font-semibold">{authors.length}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-950">Libros</p>
                <p className="mt-2 text-3xl font-semibold">{books.length}</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-gray-950">Generos unicos</p>
                <p className="mt-2 text-3xl font-semibold">{genres.length}</p>
              </div>
            </>
          )}
        </section>

        <section className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <form className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm" onSubmit={createAuthor}>
            <h2 className="text-lg font-semibold">Crear autor</h2>
            <div className="mt-4 flex flex-col gap-4">
              <label className="text-sm font-semibold text-gray-950">
                Nombre
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-teal-600"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                />
              </label>
              <label className="text-sm font-semibold text-gray-950">
                Bio
                <textarea
                  className="mt-1 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-teal-600"
                  value={form.bio}
                  onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))}
                />
              </label>
              <label className="text-sm font-semibold text-gray-950">
                Año nacimiento
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:border-teal-600"
                  type="number"
                  value={form.birthYear}
                  onChange={(event) => setForm((current) => ({ ...current, birthYear: event.target.value }))}
                />
              </label>
              {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
              <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={saving} type="submit">
                {saving ? "Guardando..." : "Guardar autor"}
              </button>
            </div>
          </form>

          <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="text-lg font-semibold">Autores</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 4 }).map((_, index) => (
                  <div className="h-24 animate-pulse bg-white p-5" key={index} />
                ))
              ) : authors.length === 0 ? (
                <p className="p-5 text-sm text-slate-500">No hay autores registrados.</p>
              ) : (
                authors.map((author) => (
                  <article className="p-5" key={author.id}>
                    {editingId === author.id ? (
                      <div className="grid gap-3 md:grid-cols-3">
                        <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={editForm.name} onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))} />
                        <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" type="number" value={editForm.birthYear} onChange={(event) => setEditForm((current) => ({ ...current, birthYear: event.target.value }))} />
                        <input className="rounded-md border border-slate-300 px-3 py-2 text-gray-950" value={editForm.bio} onChange={(event) => setEditForm((current) => ({ ...current, bio: event.target.value }))} />
                        <div className="flex gap-2 md:col-span-3">
                          <button className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={saving} onClick={() => void updateAuthor(author.id)} type="button">Guardar</button>
                          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium" onClick={() => setEditingId(null)} type="button">Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <h3 className="text-base font-semibold text-gray-950">{author.name}</h3>
                          <p className="mt-1 text-sm text-gray-700">
                            {author.birthYear ? `Nacimiento: ${author.birthYear}` : "Sin año de nacimiento"} · {author._count?.books ?? author.books.length} libros
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50" onClick={() => startEdit(author)} type="button">Editar</button>
                          <button className="rounded-md border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60" disabled={deletingId === author.id} onClick={() => void deleteAuthor(author.id)} type="button">
                            {deletingId === author.id ? "Eliminando..." : "Eliminar"}
                          </button>
                          <Link className="rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800" href={`/authors/${author.id}`}>Ver libros</Link>
                        </div>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
