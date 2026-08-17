import json
import os
import sys
from datetime import datetime, timezone

import jpype
import mpxj


# =========================================================
# FILES
# =========================================================

MPP_FILE = os.path.join(
    os.getcwd(),
    "data",
    "Yula Globus Neo.mpp",
)

OUTPUT_FILE = os.path.join(
    os.getcwd(),
    "data",
    "mpp-dependencies.json",
)


# =========================================================
# JAVA / JVM
# =========================================================

def find_java_home():

    # -----------------------------------------------------
    # JAVA_HOME
    # -----------------------------------------------------

    java_home = os.environ.get(
        "JAVA_HOME"
    )

    if java_home:

        jvm_path = os.path.join(
            java_home,
            "bin",
            "server",
            "jvm.dll",
        )

        if os.path.isfile(jvm_path):
            return java_home


    # -----------------------------------------------------
    # Current-user Eclipse Adoptium
    # -----------------------------------------------------

    user_profile = os.environ.get(
        "USERPROFILE"
    )

    if user_profile:

        adoptium_dir = os.path.join(
            user_profile,
            "AppData",
            "Local",
            "Programs",
            "Eclipse Adoptium",
        )

        if os.path.isdir(
            adoptium_dir
        ):

            try:

                directories = os.listdir(
                    adoptium_dir
                )

                directories.sort(
                    reverse=True
                )

                for directory in directories:

                    candidate = os.path.join(
                        adoptium_dir,
                        directory,
                    )

                    jvm_path = os.path.join(
                        candidate,
                        "bin",
                        "server",
                        "jvm.dll",
                    )

                    if os.path.isfile(
                        jvm_path
                    ):

                        return candidate

            except Exception:
                pass


    # -----------------------------------------------------
    # Program Files Eclipse Adoptium
    # -----------------------------------------------------

    program_files = os.environ.get(
        "ProgramFiles"
    )

    if program_files:

        adoptium_dir = os.path.join(
            program_files,
            "Eclipse Adoptium",
        )

        if os.path.isdir(
            adoptium_dir
        ):

            try:

                directories = os.listdir(
                    adoptium_dir
                )

                directories.sort(
                    reverse=True
                )

                for directory in directories:

                    candidate = os.path.join(
                        adoptium_dir,
                        directory,
                    )

                    jvm_path = os.path.join(
                        candidate,
                        "bin",
                        "server",
                        "jvm.dll",
                    )

                    if os.path.isfile(
                        jvm_path
                    ):

                        return candidate

            except Exception:
                pass


    return None


JAVA_HOME = find_java_home()


if not JAVA_HOME:

    raise RuntimeError(
        "Could not automatically locate a JDK."
    )


JVM_PATH = os.path.join(
    JAVA_HOME,
    "bin",
    "server",
    "jvm.dll",
)


if not os.path.isfile(
    JVM_PATH
):

    raise RuntimeError(
        "jvm.dll was not found at:\n"
        f"{JVM_PATH}"
    )


# =========================================================
# JAVA -> PYTHON CONVERSION
# =========================================================

def native_value(value):

    """
    Convert MPXJ / Java values into values that Python's
    json module can serialize.

    This is important because MPXJ returns Java objects
    such as java.lang.String.
    """

    if value is None:
        return None


    # -----------------------------------------------------
    # Python primitives
    # -----------------------------------------------------

    if isinstance(
        value,
        (
            str,
            int,
            float,
            bool,
        )
    ):

        return value


    # -----------------------------------------------------
    # Java String / Java primitive wrappers
    # -----------------------------------------------------

    try:

        java_class = str(
            value.getClass()
            .getName()
        )

        if java_class in (
            "java.lang.String",
            "java.lang.Integer",
            "java.lang.Long",
            "java.lang.Short",
            "java.lang.Byte",
            "java.lang.Float",
            "java.lang.Double",
            "java.lang.Boolean",
        ):

            if java_class == "java.lang.String":
                return str(value)

            if java_class == "java.lang.Boolean":
                return bool(value)

            if (
                java_class
                in (
                    "java.lang.Integer",
                    "java.lang.Long",
                    "java.lang.Short",
                    "java.lang.Byte",
                )
            ):
                return int(value)

            return float(value)

    except Exception:
        pass


    # -----------------------------------------------------
    # Java Date
    # -----------------------------------------------------

    try:

        if hasattr(
            value,
            "toInstant"
        ):

            return str(
                value
            )

    except Exception:
        pass


    # -----------------------------------------------------
    # Generic fallback
    # -----------------------------------------------------

    try:
        return str(value)

    except Exception:
        return None


# =========================================================
# SAFE HELPERS
# =========================================================

def safe_string(value):

    if value is None:
        return None

    try:
        return str(value)

    except Exception:
        return None


def safe_date(value):

    if value is None:
        return None

    try:
        return str(value)

    except Exception:
        return None


def get_task_id(task):

    try:

        value = task.getID()

        if value is None:
            return None

        return int(value)

    except Exception:
        return None


def get_unique_id(task):

    try:

        value = task.getUniqueID()

        if value is None:
            return None

        return int(value)

    except Exception:
        return None


def get_name(task):

    try:

        return safe_string(
            task.getName()
        )

    except Exception:
        return None


def get_start(task):

    try:

        return safe_date(
            task.getStart()
        )

    except Exception:
        return None


def get_finish(task):

    try:

        return safe_date(
            task.getFinish()
        )

    except Exception:
        return None


def get_outline_number(task):

    try:

        return safe_string(
            task.getOutlineNumber()
        )

    except Exception:
        return None


def get_wbs(task):

    try:

        return safe_string(
            task.getWBS()
        )

    except Exception:
        return None


def get_outline_level(task):

    try:

        value = task.getOutlineLevel()

        if value is None:
            return None

        return int(value)

    except Exception:
        return None


# =========================================================
# DEPENDENCY HELPERS
# =========================================================

def get_relation_lag_days(relation):

    try:

        lag = relation.getLag()

        if lag is None:
            return 0

        duration = float(
            lag.getDuration()
        )

        units = str(
            lag.getUnits()
        ).upper()


        if "DAY" in units:
            return duration


        if "HOUR" in units:
            return duration / 8.0


        if "MINUTE" in units:
            return duration / 480.0


        if "WEEK" in units:
            return duration * 5.0


        return 0

    except Exception:
        return 0


def get_relation_type(relation):

    try:

        relation_type = (
            relation.getType()
        )

        if relation_type is None:
            return "FS"

        return str(
            relation_type
        )

    except Exception:

        return "FS"


# =========================================================
# TASK RECORD
# =========================================================

def task_record(task):

    return {

        "id":
            get_task_id(
                task
            ),

        "uniqueId":
            get_unique_id(
                task
            ),

        "name":
            get_name(
                task
            ),

        "start":
            get_start(
                task
            ),

        "finish":
            get_finish(
                task
            ),

        "outlineNumber":
            get_outline_number(
                task
            ),

        "wbs":
            get_wbs(
                task
            ),

        "outlineLevel":
            get_outline_level(
                task
            ),
    }


# =========================================================
# MAIN
# =========================================================

def main():

    # -----------------------------------------------------
    # Validate MPP
    # -----------------------------------------------------

    if not os.path.exists(
        MPP_FILE
    ):

        raise FileNotFoundError(
            "MPP file not found:\n"
            f"{MPP_FILE}"
        )


    # -----------------------------------------------------
    # Header
    # -----------------------------------------------------

    print("")

    print(
        "=============================================="
    )

    print(
        "YULA MPP DEPENDENCY EXTRACTION"
    )

    print(
        "=============================================="
    )

    print("")

    print(
        "JAVA_HOME:"
    )

    print(
        JAVA_HOME
    )

    print("")

    print(
        "JVM:"
    )

    print(
        JVM_PATH
    )

    print("")

    print(
        "Reading:"
    )

    print(
        MPP_FILE
    )

    print("")


    # -----------------------------------------------------
    # Start JVM
    # -----------------------------------------------------

    if not jpype.isJVMStarted():

        print(
            "Starting JVM..."
        )

        jpype.startJVM(
            JVM_PATH
        )

        print(
            "JVM started successfully."
        )

    else:

        print(
            "JVM is already running."
        )


    try:

        # -------------------------------------------------
        # MPXJ
        # -------------------------------------------------

        from org.mpxj.reader import (
            UniversalProjectReader
        )


        # -------------------------------------------------
        # Load MPP
        # -------------------------------------------------

        print("")

        print(
            "Loading MPP..."
        )

        reader = (
            UniversalProjectReader()
        )

        project = reader.read(
            MPP_FILE
        )

        print(
            "MPP loaded successfully."
        )


        # -------------------------------------------------
        # Tasks
        # -------------------------------------------------

        print("")

        print(
            "Reading MPP tasks..."
        )

        all_tasks = list(
            project.getTasks()
        )

        print(
            f"Tasks found: {len(all_tasks)}"
        )


        # -------------------------------------------------
        # Task lookup
        # -------------------------------------------------

        task_map = {}


        for task in all_tasks:

            unique_id = (
                get_unique_id(
                    task
                )
            )

            task_id = (
                get_task_id(
                    task
                )
            )


            if unique_id is not None:

                task_map[
                    ("uniqueId", unique_id)
                ] = task


            if task_id is not None:

                task_map[
                    ("id", task_id)
                ] = task


        # -------------------------------------------------
        # Extract dependencies
        # -------------------------------------------------

        dependencies = []

        seen = set()


        for task in all_tasks:

            try:

                relations = (
                    task.getPredecessors()
                )

            except Exception:

                relations = []


            if relations is None:
                continue


            for relation in relations:

                try:

                    predecessor = (
                        relation
                        .getPredecessorTask()
                    )

                    successor = (
                        relation
                        .getSuccessorTask()
                    )

                except Exception:

                    continue


                if (
                    predecessor is None
                    or successor is None
                ):

                    continue


                predecessor_uid = (
                    get_unique_id(
                        predecessor
                    )
                )

                successor_uid = (
                    get_unique_id(
                        successor
                    )
                )


                dependency_type = (
                    get_relation_type(
                        relation
                    )
                )


                lag_days = (
                    get_relation_lag_days(
                        relation
                    )
                )


                relation_key = (
                    predecessor_uid,
                    successor_uid,
                    dependency_type,
                    lag_days,
                )


                if relation_key in seen:
                    continue


                seen.add(
                    relation_key
                )


                dependencies.append(
                    {

                        "predecessor":
                            task_record(
                                predecessor
                            ),

                        "successor":
                            task_record(
                                successor
                            ),

                        "dependencyType":
                            dependency_type,

                        "lagDays":
                            lag_days,
                    }
                )


        # -------------------------------------------------
        # Build JSON result
        # -------------------------------------------------

        result = {

            "source":
                os.path.basename(
                    MPP_FILE
                ),

            "extractedAt":
                datetime.now(
                    timezone.utc
                ).isoformat(),

            "taskCount":
                len(
                    all_tasks
                ),

            "dependencyCount":
                len(
                    dependencies
                ),

            "dependencies":
                dependencies,
        }


        # -------------------------------------------------
        # Convert any remaining Java objects
        # -------------------------------------------------

        result = native_value_recursive(
            result
        )


        # -------------------------------------------------
        # Write JSON
        # -------------------------------------------------

        with open(
            OUTPUT_FILE,
            "w",
            encoding="utf-8",
        ) as file:

            json.dump(
                result,
                file,
                indent=2,
                ensure_ascii=False,
            )


        # -------------------------------------------------
        # Dependency statistics
        # -----------------------------------------------------

        dependency_type_counts = {}


        for dependency in dependencies:

            dependency_type = str(
                dependency[
                    "dependencyType"
                ]
            )


            dependency_type_counts[
                dependency_type
            ] = (
                dependency_type_counts.get(
                    dependency_type,
                    0
                )
                + 1
            )


        # -------------------------------------------------
        # Output
        # -------------------------------------------------

        print("")

        print(
            "=============================================="
        )

        print(
            "EXTRACTION COMPLETE"
        )

        print(
            "=============================================="
        )

        print("")

        print(
            f"Tasks:        {len(all_tasks)}"
        )

        print(
            f"Dependencies: {len(dependencies)}"
        )

        print("")

        print(
            "Output:"
        )

        print(
            OUTPUT_FILE
        )

        print("")

        print(
            "Dependency types:"
        )


        for (
            dependency_type,
            count
        ) in sorted(
            dependency_type_counts.items()
        ):

            print(
                f"  {dependency_type}: {count}"
            )


        # -------------------------------------------------
        # First 20 dependencies
        # -------------------------------------------------

        print("")

        print(
            "First 20 dependencies:"
        )

        print("")


        for (
            index,
            dependency
        ) in enumerate(
            dependencies[:20],
            start=1,
        ):

            predecessor = (
                dependency[
                    "predecessor"
                ]
            )

            successor = (
                dependency[
                    "successor"
                ]
            )


            print(
                f"{index:3}. "
                f'{predecessor["id"]} '
                f'{predecessor["name"]} '
                f'--{dependency["dependencyType"]} '
                f'({dependency["lagDays"]}d)--> '
                f'{successor["id"]} '
                f'{successor["name"]}'
            )


        print("")


    finally:

        if jpype.isJVMStarted():

            jpype.shutdownJVM()


# =========================================================
# RECURSIVE JAVA -> PYTHON CONVERSION
# =========================================================

def native_value_recursive(value):

    if value is None:
        return None


    # -----------------------------------------------------
    # Python primitives
    # -----------------------------------------------------

    if isinstance(
        value,
        (
            str,
            int,
            float,
            bool,
        )
    ):

        return value


    # -----------------------------------------------------
    # Dictionary
    # -----------------------------------------------------

    if isinstance(
        value,
        dict
    ):

        return {
            str(key):
                native_value_recursive(
                    item
                )

            for key, item
            in value.items()
        }


    # -----------------------------------------------------
    # List / tuple
    # -----------------------------------------------------

    if isinstance(
        value,
        (
            list,
            tuple,
        )
    ):

        return [
            native_value_recursive(
                item
            )

            for item in value
        ]


    # -----------------------------------------------------
    # Java object
    # -----------------------------------------------------

    try:

        java_class = str(
            value.getClass()
            .getName()
        )


        if java_class == "java.lang.String":
            return str(value)


        if java_class == "java.lang.Boolean":
            return bool(value)


        if java_class in (
            "java.lang.Integer",
            "java.lang.Long",
            "java.lang.Short",
            "java.lang.Byte",
        ):

            return int(value)


        if java_class in (
            "java.lang.Float",
            "java.lang.Double",
        ):

            return float(value)


    except Exception:
        pass


    # -----------------------------------------------------
    # Final fallback
    # -----------------------------------------------------

    try:
        return str(value)

    except Exception:
        return None


# =========================================================
# ENTRY POINT
# =========================================================

if __name__ == "__main__":

    try:

        main()

    except Exception as error:

        print("")

        print(
            "MPP extraction failed:"
        )

        print(
            error
        )

        print("")

        sys.exit(1)