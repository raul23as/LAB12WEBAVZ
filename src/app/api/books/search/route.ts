import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const sortFields = ['title', 'publishedYear', 'createdAt'] as const
const orderFields = ['asc', 'desc'] as const

type SortField = (typeof sortFields)[number]
type SortOrder = (typeof orderFields)[number]

function isSortField(value: string | null): value is SortField {
  return sortFields.includes(value as SortField)
}

function isSortOrder(value: string | null): value is SortOrder {
  return orderFields.includes(value as SortOrder)
}

function parsePositiveInt(value: string | null, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search')?.trim()
    const genre = searchParams.get('genre')?.trim()
    const authorName = searchParams.get('authorName')?.trim()
    const page = parsePositiveInt(searchParams.get('page'), 1)
    const limit = Math.min(parsePositiveInt(searchParams.get('limit'), 10), 50)
    const sortByParam = searchParams.get('sortBy')
    const orderParam = searchParams.get('order')
    const sortBy: SortField = isSortField(sortByParam)
      ? sortByParam
      : 'createdAt'
    const order: SortOrder = isSortOrder(orderParam)
      ? orderParam
      : 'desc'
    const skip = (page - 1) * limit

    const where: Prisma.BookWhereInput = {
      ...(search && {
        title: {
          contains: search,
          mode: 'insensitive',
        },
      }),
      ...(genre && {
        genre: {
          equals: genre,
        },
      }),
      ...(authorName && {
        author: {
          name: {
            contains: authorName,
            mode: 'insensitive',
          },
        },
      }),
    }

    const orderBy: Prisma.BookOrderByWithRelationInput = {
      [sortBy]: order,
    }

    const [books, total] = await Promise.all([
      prisma.book.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          author: true,
        },
      }),
      prisma.book.count({ where }),
    ])

    const totalPages = Math.ceil(total / limit)

    return NextResponse.json({
      data: books,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
