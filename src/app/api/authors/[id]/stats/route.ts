import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

type AuthorStatsContext = {
  params: Promise<{ id: string }>
}

type BookStatSource = {
  id: string
  title: string
  publishedYear: number | null
  pages: number | null
  genre: string | null
}

function getBookByYear(
  books: BookStatSource[],
  direction: 'first' | 'latest'
): BookStatSource | null {
  const datedBooks = books.filter((book) => book.publishedYear !== null)

  if (datedBooks.length === 0) {
    return null
  }

  return datedBooks.reduce((selected, book) => {
    const selectedYear = selected.publishedYear ?? 0
    const bookYear = book.publishedYear ?? 0

    if (direction === 'first') {
      return bookYear < selectedYear ? book : selected
    }

    return bookYear > selectedYear ? book : selected
  })
}

function getBookByPages(
  books: BookStatSource[],
  direction: 'longest' | 'shortest'
): BookStatSource | null {
  const pagedBooks = books.filter((book) => book.pages !== null)

  if (pagedBooks.length === 0) {
    return null
  }

  return pagedBooks.reduce((selected, book) => {
    const selectedPages = selected.pages ?? 0
    const bookPages = book.pages ?? 0

    if (direction === 'longest') {
      return bookPages > selectedPages ? book : selected
    }

    return bookPages < selectedPages ? book : selected
  })
}

export async function GET(
  _request: Request,
  { params }: AuthorStatsContext
) {
  try {
    const { id } = await params

    const author = await prisma.author.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        books: {
          select: {
            id: true,
            title: true,
            publishedYear: true,
            pages: true,
            genre: true,
          },
        },
      },
    })

    if (!author) {
      return NextResponse.json(
        { error: 'Author not found' },
        { status: 404 }
      )
    }

    const books = author.books
    const totalBooks = books.length
    const firstBook = getBookByYear(books, 'first')
    const latestBook = getBookByYear(books, 'latest')
    const longestBook = getBookByPages(books, 'longest')
    const shortestBook = getBookByPages(books, 'shortest')
    const pagedBooks = books.filter((book) => book.pages !== null)
    const totalPages = pagedBooks.reduce((sum, book) => sum + (book.pages ?? 0), 0)
    const averagePages = pagedBooks.length > 0
      ? Math.round(totalPages / pagedBooks.length)
      : 0
    const genres = Array.from(
      new Set(books.map((book) => book.genre).filter((genre): genre is string => Boolean(genre)))
    )

    return NextResponse.json({
      authorId: author.id,
      authorName: author.name,
      totalBooks,
      firstBook: firstBook && firstBook.publishedYear !== null
        ? { title: firstBook.title, year: firstBook.publishedYear }
        : null,
      latestBook: latestBook && latestBook.publishedYear !== null
        ? { title: latestBook.title, year: latestBook.publishedYear }
        : null,
      averagePages,
      genres,
      longestBook: longestBook && longestBook.pages !== null
        ? { title: longestBook.title, pages: longestBook.pages }
        : null,
      shortestBook: shortestBook && shortestBook.pages !== null
        ? { title: shortestBook.title, pages: shortestBook.pages }
        : null,
    })
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
