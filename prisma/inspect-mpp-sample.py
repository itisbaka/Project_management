import os
import sys

import jpype
import jpype.imports
import mpxj


# ============================================================
# CONFIGURATION
# ============================================================

JAVA_HOME = (
    r"C:\Users\praneeth\AppData\Local\Programs"
    r"\Eclipse Adoptium\jdk-21.0.12.8-hotspot"
)

JVM_PATH = os.path.join(
    JAVA_HOME,
    "bin",
    "server",
    "jvm.dll",
)

MPP_FILE = os.path.join(
    os.getcwd(),
    "data",
    "Yula Globus Neo.mpp",
)


# ============================================================
# HELPERS
# ============================================================

def safe(value):
    if value is None:
        return ""

    try:
        return str(value)
    except Exception:
        return ""


def get(task, method):
    try:
        return safe(
            getattr(task, method)()
        )
    except Exception:
        return ""


def collect_tasks(task, result):
    result.append(task)

    try:
        children = task.getChildTasks()

        if children:
            for child in children:
                collect_tasks(
                    child,
                    result,
                )

    except Exception:
        pass


# ============================================================
# MAIN
# ============================================================

def main():

    print("")
    print("==============================================")
    print("MPP TASK SAMPLE INSPECTION")
    print("==============================================")
    print("")

    print("JAVA_HOME:")
    print(JAVA_HOME)

    print("")

    print("JVM:")
    print(JVM_PATH)

    print("")

    print("MPP:")
    print(MPP_FILE)

    print("")

    # --------------------------------------------------------
    # VERIFY FILES
    # --------------------------------------------------------

    if not os.path.exists(JVM_PATH):
        raise RuntimeError(
            "jvm.dll not found:\n"
            + JVM_PATH
        )

    if not os.path.exists(MPP_FILE):
        raise FileNotFoundError(
            f"MPP file not found:\n{MPP_FILE}"
        )

    print("JVM file verified.")
    print("MPP file verified.")
    print("")

    # --------------------------------------------------------
    # START JVM
    # --------------------------------------------------------

    print("Starting JVM...")

    jpype.startJVM(
        JVM_PATH,
        convertStrings=True,
    )

    print("JVM started successfully.")
    print("")

    try:

        # ----------------------------------------------------
        # LOAD MPXJ
        # ----------------------------------------------------

        from org.mpxj.reader import (
            UniversalProjectReader,
        )

        print("MPXJ loaded successfully.")
        print("")

        # ----------------------------------------------------
        # READ MPP
        # ----------------------------------------------------

        reader = (
            UniversalProjectReader()
        )

        print("Loading MPP...")

        project = reader.read(
            MPP_FILE
        )

        print("MPP loaded successfully.")
        print("")

        # ----------------------------------------------------
        # READ TASKS
        # ----------------------------------------------------

        print("Reading MPP tasks...")

        top_tasks = list(
            project.getTasks()
        )

        print(
            f"Top-level tasks: {len(top_tasks)}"
        )

        all_tasks = []

        for task in top_tasks:

            collect_tasks(
                task,
                all_tasks,
            )

        print(
            f"Total tasks discovered: "
            f"{len(all_tasks)}"
        )

        print("")

        # ----------------------------------------------------
        # SELECT REPRESENTATIVE TASKS
        # ----------------------------------------------------

        print(
            "=============================================="
        )

        print(
            "REPRESENTATIVE MPP TASKS"
        )

        print(
            "=============================================="
        )

        print("")

        selected = []

        # First 10 tasks
        for task in all_tasks:

            if len(selected) >= 10:
                break

            selected.append(
                task
            )

        # Summary tasks
        for task in all_tasks:

            if len(selected) >= 20:
                break

            summary = get(
                task,
                "getSummary",
            ).lower()

            if summary == "true":

                if task not in selected:
                    selected.append(
                        task
                    )

        # Leaf/task activities
        for task in all_tasks:

            if len(selected) >= 30:
                break

            summary = get(
                task,
                "getSummary",
            ).lower()

            if summary != "true":

                if task not in selected:
                    selected.append(
                        task
                    )

        # ----------------------------------------------------
        # PRINT TASKS
        # ----------------------------------------------------

        for index, task in enumerate(
            selected,
            start=1,
        ):

            print(
                "----------------------------------------------"
            )

            print(
                f"TASK {index}"
            )

            print(
                "----------------------------------------------"
            )

            print(
                "ID:              ",
                get(
                    task,
                    "getID",
                ),
            )

            print(
                "Unique ID:       ",
                get(
                    task,
                    "getUniqueID",
                ),
            )

            print(
                "Name:            ",
                get(
                    task,
                    "getName",
                ),
            )

            print(
                "WBS:             ",
                get(
                    task,
                    "getWBS",
                ),
            )

            print(
                "Outline Number:  ",
                get(
                    task,
                    "getOutlineNumber",
                ),
            )

            print(
                "Outline Level:   ",
                get(
                    task,
                    "getOutlineLevel",
                ),
            )

            print(
                "Summary:         ",
                get(
                    task,
                    "getSummary",
                ),
            )

            print(
                "Start:           ",
                get(
                    task,
                    "getStart",
                ),
            )

            print(
                "Finish:          ",
                get(
                    task,
                    "getFinish",
                ),
            )

            print(
                "Duration:        ",
                get(
                    task,
                    "getDuration",
                ),
            )

            # ------------------------------------------------
            # ACTUAL MPP PROGRESS
            # ------------------------------------------------

            print(
                "Percent Complete:",
                get(
                    task,
                    "getPercentageComplete",
                ),
            )

            # ------------------------------------------------
            # PREDECESSORS
            # ------------------------------------------------

            try:

                predecessors = (
                    task.getPredecessors()
                )

                if predecessors:

                    print(
                        "Predecessors:    ",
                        len(
                            predecessors
                        ),
                    )

                    for relation in list(
                        predecessors
                    )[:5]:

                        try:

                            predecessor = (
                                relation
                                .getPredecessorTask()
                            )

                            print(
                                "  <-",
                                get(
                                    predecessor,
                                    "getID",
                                ),
                                get(
                                    predecessor,
                                    "getUniqueID",
                                ),
                                get(
                                    predecessor,
                                    "getName",
                                ),
                                "[",
                                get(
                                    relation,
                                    "getType",
                                ),
                                "]",
                            )

                        except Exception:
                            pass

                else:

                    print(
                        "Predecessors:     0"
                    )

            except Exception:

                print(
                    "Predecessors:     ERROR"
                )

            print("")

        # ----------------------------------------------------
        # PROGRESS STATISTICS
        # ----------------------------------------------------

        print(
            "=============================================="
        )

        print(
            "MPP PROGRESS STATISTICS"
        )

        print(
            "=============================================="
        )

        progress_values = []

        for task in all_tasks:

            raw = get(
                task,
                "getPercentageComplete",
            )

            if raw == "":
                continue

            try:

                value = float(
                    raw
                )

                progress_values.append(
                    value
                )

            except Exception:
                pass

        print(
            "Tasks with progress values: "
            f"{len(progress_values)}"
        )

        if progress_values:

            greater_than_zero = sum(
                1
                for value in progress_values
                if value > 0
            )

            completed = sum(
                1
                for value in progress_values
                if value >= 100
            )

            average = (
                sum(progress_values)
                / len(progress_values)
            )

            print(
                "Tasks > 0%:                "
                f"{greater_than_zero}"
            )

            print(
                "Tasks = 100%:              "
                f"{completed}"
            )

            print(
                "Average progress:          "
                f"{average:.2f}%"
            )

        else:

            print(
                "No numeric progress values found."
            )

        print("")

        # ----------------------------------------------------
        # COMPLETE
        # ----------------------------------------------------

        print(
            "=============================================="
        )

        print(
            "INSPECTION COMPLETE"
        )

        print(
            "=============================================="
        )

        print("")

    finally:

        if jpype.isJVMStarted():

            jpype.shutdownJVM()


# ============================================================
# ENTRY POINT
# ============================================================

if __name__ == "__main__":

    try:

        main()

    except Exception as error:

        print("")

        print(
            "MPP inspection failed:"
        )

        print(
            error
        )

        print("")

        sys.exit(1)