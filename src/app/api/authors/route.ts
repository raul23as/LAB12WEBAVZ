import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

function toNullableInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export async function GET() {
  try {
    const authors = await prisma.author.findMany({
      include: {
        books: true,
        _count: {
          select: { books: true },
        },
      },
      orderBy: {
        name: 'asc',
      },
    })

    return NextResponse.json(authors)
  } catch {
    return NextResponse.json(
      { error: 'Error al obtener autores' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as {
      name?: string
      email?: string
      bio?: string
      nationality?: string
      birthYear?: unknown
    }
    const { name, email, bio, nationality, birthYear } = body

    if (!name?.trim()) {
      return NextResponse.json(
        { error: 'Nombre es requerido' },
        { status: 400 }
      )
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (email && !emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Email invalido' },
        { status: 400 }
      )
    }

    const author = await prisma.author.create({
      data: {
        name: name.trim(),
        email: email || `author-${Date.now()}@library.local`,
        bio: bio || null,
        nationality: nationality || null,
        birthYear: toNullableInt(birthYear),
      },
      include: {
        books: true,
        _count: {
          select: { books: true },
        },
      },
    })

    return NextResponse.json(author, { status: 201 })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'El email ya esta registrado' },
        { status: 409 }
      )
    }

    return NextResponse.json(
      { error: 'Error al crear autor' },
      { status: 500 }
    )
  }
}
