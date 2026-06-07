import { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

type BookRouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(
  _request: Request,
  { params }: BookRouteContext
) {
  try {
    const { id } = await params

    const book = await prisma.book.findUnique({
      where: { id },
      include: {
        author: true,
      },
    })

    if (!book) {
      return NextResponse.json(
        { error: 'Libro no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json(book)
  } catch {
    return NextResponse.json(
      { error: 'Error al obtener libro' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: BookRouteContext
) {
  try {
    const { id } = await params
    const body = await request.json()
    const {
      title,
      description,
      isbn,
      publishedYear,
      genre,
      pages,
      authorId,
    } = body

    if (title && title.length < 3) {
      return NextResponse.json(
        { error: 'El titulo debe tener al menos 3 caracteres' },
        { status: 400 }
      )
    }

    if (pages && pages < 1) {
      return NextResponse.json(
        { error: 'El numero de paginas debe ser mayor a 0' },
        { status: 400 }
      )
    }

    if (authorId) {
      const authorExists = await prisma.author.findUnique({
        where: { id: authorId },
      })

      if (!authorExists) {
        return NextResponse.json(
          { error: 'El autor especificado no existe' },
          { status: 404 }
        )
      }
    }

    const book = await prisma.book.update({
      where: { id },
      data: {
        title,
        description,
        isbn,
        publishedYear: publishedYear ? parseInt(publishedYear) : undefined,
        genre,
        pages: pages ? parseInt(pages) : undefined,
        authorId,
      },
      include: {
        author: true,
      },
    })

    return NextResponse.json(book)
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') {
        return NextResponse.json(
          { error: 'Libro no encontrado' },
          { status: 404 }
        )
      }

      if (error.code === 'P2002') {
        return NextResponse.json(
          { error: 'El ISBN ya existe' },
          { status: 409 }
        )
      }
    }

    return NextResponse.json(
      { error: 'Error al actualizar libro' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: Request,
  { params }: BookRouteContext
) {
  try {
    const { id } = await params

    await prisma.book.delete({
      where: { id },
    })

    return NextResponse.json({
      message: 'Libro eliminado correctamente',
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json(
        { error: 'Libro no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json(
      { error: 'Error al eliminar libro' },
      { status: 500 }
    )
  }
}
