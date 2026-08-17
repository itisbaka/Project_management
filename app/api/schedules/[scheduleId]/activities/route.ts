import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  context: {
    params: Promise<{
      scheduleId: string;
    }>;
  }
) {
  try {
    const { scheduleId } =
      await context.params;

    console.log(
      "Fetching activities for schedule:",
      scheduleId
    );

    const activities =
      await prisma.activity.findMany({
        where: {
          scheduleId,
        },

        orderBy: {
          rowNumber: "asc",
        },

        include: {
          /*
           * =================================================
           * PREDECESSORS
           * =================================================
           */

          predecessors: {
            include: {
              predecessor: true,
            },
          },

          /*
           * =================================================
           * SUCCESSORS
           * =================================================
           */

          successors: {
            include: {
              successor: true,
            },
          },

          /*
           * =================================================
           * COMMENTS
           * =================================================
           */

          comments: {
            orderBy: {
              createdAt: "desc",
            },
          },

          /*
           * =================================================
           * REFERENCES
           * =================================================
           */

          references: true,

          /*
           * =================================================
           * VERSION HISTORY
           * =================================================
           */

          versions: {
            include: {
              version: true,
            },

            orderBy: {
              version: {
                version: "desc",
              },
            },
          },

          /*
           * =================================================
           * RESOURCES
           * =================================================
           */

          resources: true,
        },
      });

    return NextResponse.json(
      activities
    );
  } catch (error) {
    console.error(
      "Failed to fetch activities:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Failed to fetch activities",
      },
      {
        status: 500,
      }
    );
  }
}