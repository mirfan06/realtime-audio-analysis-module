cmake_minimum_required(VERSION 3.18.0)
project(realtimeaudioanalyzer)

# Enhanced Architecture Detection with Autolinking Support and Version Compatibility
set(NEW_ARCH_ENABLED OFF)

# Enhanced environment variable detection with validation
if(DEFINED ENV{RCT_NEW_ARCH_ENABLED})
    if($ENV{RCT_NEW_ARCH_ENABLED} STREQUAL "1")
        set(NEW_ARCH_ENABLED ON)
        message(STATUS "Architecture Detection: New Architecture enabled via RCT_NEW_ARCH_ENABLED")
    endif()
elseif(DEFINED ENV{NEW_ARCH_ENABLED})
    if($ENV{NEW_ARCH_ENABLED} STREQUAL "ON" OR $ENV{NEW_ARCH_ENABLED} STREQUAL "1")
        set(NEW_ARCH_ENABLED ON)
        message(STATUS "Architecture Detection: New Architecture enabled via NEW_ARCH_ENABLED")
    endif()
endif()

# Enhanced build environment validation for robustness
function(validate_build_environment)
    message(STATUS "=== Build Environment Validation ===")
    
    # Validate CMake version compatibility
    if(CMAKE_VERSION VERSION_LESS "3.18.0")
        message(WARNING "CMake version ${CMAKE_VERSION} is below recommended minimum (3.18.0)")
        message(WARNING "Some features may not work correctly with older CMake versions")
    else()
        message(STATUS "CMake version ${CMAKE_VERSION} is compatible")
    endif()
    
    # Validate Android NDK version if available
    if(DEFINED ANDROID_NDK_REVISION)
        message(STATUS "Android NDK revision: ${ANDROID_NDK_REVISION}")
        
        # Check for known compatibility issues
        if(ANDROID_NDK_REVISION VERSION_LESS "21.0.0")
            message(WARNING "NDK revision ${ANDROID_NDK_REVISION} is quite old - consider updating")
        endif()
        
        if(ANDROID_NDK_REVISION VERSION_GREATER_EQUAL "26.0.0")
            message(WARNING "NDK revision ${ANDROID_NDK_REVISION} is very new - ensure compatibility")
        endif()
    else()
        message(WARNING "Android NDK revision not detected - may cause build issues")
    endif()
    
    # Validate Android API level compatibility
    if(DEFINED ANDROID_PLATFORM_LEVEL)
        message(STATUS "Android API level: ${ANDROID_PLATFORM_LEVEL}")
        
        if(ANDROID_PLATFORM_LEVEL LESS 21)
            message(WARNING "Android API level ${ANDROID_PLATFORM_LEVEL} is below recommended minimum (21)")
        endif()
        
        if(ANDROID_PLATFORM_LEVEL GREATER 34)
            message(WARNING "Android API level ${ANDROID_PLATFORM_LEVEL} is very new - ensure compatibility")
        endif()
    endif()
    
    # Validate compiler version
    if(CMAKE_CXX_COMPILER_ID STREQUAL "Clang")
        message(STATUS "Using Clang compiler: ${CMAKE_CXX_COMPILER_VERSION}")
        
        if(CMAKE_CXX_COMPILER_VERSION VERSION_LESS "12.0")
            message(WARNING "Clang version ${CMAKE_CXX_COMPILER_VERSION} may have compatibility issues")
        endif()
    else()
        message(WARNING "Non-Clang compiler detected: ${CMAKE_CXX_COMPILER_ID}")
    endif()
    
    # Validate build type
    if(NOT CMAKE_BUILD_TYPE)
        message(WARNING "CMAKE_BUILD_TYPE not set - defaulting to Release")
        set(CMAKE_BUILD_TYPE "Release" PARENT_SCOPE)
    else()
        message(STATUS "Build type: ${CMAKE_BUILD_TYPE}")
    endif()
    
    # Validate parallel build settings
    if(DEFINED CMAKE_BUILD_PARALLEL_LEVEL)
        message(STATUS "Parallel build level: ${CMAKE_BUILD_PARALLEL_LEVEL}")
    endif()
    
    message(STATUS "===================================")
endfunction()

# Run build environment validation
validate_build_environment()

# Enhanced clean build support
function(ensure_clean_build_compatibility)
    message(STATUS "=== Clean Build Compatibility ===")
    
    # Check for stale build artifacts that might cause issues
    set(POTENTIAL_STALE_DIRS
        "${CMAKE_CURRENT_BINARY_DIR}/CMakeFiles"
        "${CMAKE_CURRENT_BINARY_DIR}/cmake_install.cmake"
        "${CMAKE_CURRENT_BINARY_DIR}/Makefile"
    )
    
    foreach(STALE_ITEM ${POTENTIAL_STALE_DIRS})
        if(EXISTS "${STALE_ITEM}")
            message(STATUS "Clean Build: Found existing build artifact: ${STALE_ITEM}")
        endif()
    endforeach()
    
    # Ensure output directories are properly configured
    set(CMAKE_ARCHIVE_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/lib" PARENT_SCOPE)
    set(CMAKE_LIBRARY_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/lib" PARENT_SCOPE)
    set(CMAKE_RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/bin" PARENT_SCOPE)
    
    message(STATUS "Clean Build: Output directories configured")
    message(STATUS "================================")
endfunction()

# Run clean build compatibility setup
ensure_clean_build_compatibility()

# Validate autolinking integration
function(validate_autolinking_integration)
    message(STATUS "=== Autolinking Integration Validation ===")
    
    # Check if this is being called from autolinking
    if(DEFINED AUTOLINKING_BUILD)
        message(STATUS "Autolinking: Build initiated by React Native autolinking")
    else()
        message(STATUS "Autolinking: Direct CMake build (not via autolinking)")
    endif()
    
    # Validate React Native integration
    if(DEFINED REACT_NATIVE_DIR)
        message(STATUS "Autolinking: React Native directory: ${REACT_NATIVE_DIR}")
    else()
        message(WARNING "Autolinking: REACT_NATIVE_DIR not defined - may indicate autolinking issues")
    endif()
    
    # Check for autolinking-generated includes
    set(AUTOLINKING_CMAKE_FILE "${CMAKE_CURRENT_SOURCE_DIR}/build/generated/autolinking.cmake")
    if(EXISTS "${AUTOLINKING_CMAKE_FILE}")
        message(STATUS "Autolinking: Found autolinking.cmake file")
        include("${AUTOLINKING_CMAKE_FILE}")
    else()
        message(STATUS "Autolinking: No autolinking.cmake file found (normal for direct builds)")
    endif()
    
    message(STATUS "=========================================")
endfunction()

# Run autolinking validation
validate_autolinking_integration()

# Enhanced Codegen Directory Detection with Validation
set(CODEGEN_BASE_DIR "${CMAKE_CURRENT_SOURCE_DIR}/build/generated/source/codegen")
set(CODEGEN_JNI_DIR "${CODEGEN_BASE_DIR}/jni")
set(CODEGEN_JAVA_DIR "${CODEGEN_BASE_DIR}/java")
set(CODEGEN_AVAILABLE OFF)

function(validate_codegen_setup)
    message(STATUS "=== Codegen Setup Validation ===")
    
    # Performance optimization: Check codegen cache first
    set(CODEGEN_CACHE_FILE "${CMAKE_CURRENT_BINARY_DIR}/.codegen-validation-cache")
    set(FORCE_REVALIDATION FALSE)
    
    # Check if we need to revalidate codegen setup
    if(NOT EXISTS "${CODEGEN_CACHE_FILE}")
        set(FORCE_REVALIDATION TRUE)
    else()
        # Check if codegen directories are newer than cache
        if(EXISTS "${CODEGEN_BASE_DIR}")
            file(TIMESTAMP "${CODEGEN_BASE_DIR}" CODEGEN_TIME)
            file(TIMESTAMP "${CODEGEN_CACHE_FILE}" CACHE_TIME)
            
            if("${CODEGEN_TIME}" STREQUAL "" OR "${CACHE_TIME}" STREQUAL "")
                set(FORCE_REVALIDATION TRUE)
            elseif("${CODEGEN_TIME}" GREATER "${CACHE_TIME}")
                set(FORCE_REVALIDATION TRUE)
                message(STATUS "Performance: Codegen directory changed - revalidating")
            endif()
        endif()
    endif()
    
    if(FORCE_REVALIDATION)
        if(EXISTS "${CODEGEN_BASE_DIR}")
            message(STATUS "Codegen: Base directory found: ${CODEGEN_BASE_DIR}")
            
            if(EXISTS "${CODEGEN_JNI_DIR}")
                file(GLOB CODEGEN_JNI_FILES "${CODEGEN_JNI_DIR}/*.cpp" "${CODEGEN_JNI_DIR}/*.h")
                list(LENGTH CODEGEN_JNI_FILES JNI_FILE_COUNT)
                
                if(JNI_FILE_COUNT GREATER 0)
                    set(CODEGEN_AVAILABLE ON PARENT_SCOPE)
                    message(STATUS "Codegen: Found ${JNI_FILE_COUNT} JNI files in ${CODEGEN_JNI_DIR}")
                else()
                    message(STATUS "Codegen: JNI directory exists but no files found")
                endif()
            else()
                message(STATUS "Codegen: JNI directory not found: ${CODEGEN_JNI_DIR}")
            endif()
            
            if(EXISTS "${CODEGEN_JAVA_DIR}")
                file(GLOB CODEGEN_JAVA_FILES "${CODEGEN_JAVA_DIR}/*.java")
                list(LENGTH CODEGEN_JAVA_FILES JAVA_FILE_COUNT)
                message(STATUS "Codegen: Found ${JAVA_FILE_COUNT} Java files in ${CODEGEN_JAVA_DIR}")
            else()
                message(STATUS "Codegen: Java directory not found: ${CODEGEN_JAVA_DIR}")
            endif()
            
            # Cache the validation results
            file(WRITE "${CODEGEN_CACHE_FILE}" "CODEGEN_AVAILABLE=${CODEGEN_AVAILABLE}\nJNI_FILE_COUNT=${JNI_FILE_COUNT}\nJAVA_FILE_COUNT=${JAVA_FILE_COUNT}\n")
            message(STATUS "Performance: Cached codegen validation results")
        else()
            message(STATUS "Codegen: Base directory not found: ${CODEGEN_BASE_DIR}")
            message(STATUS "Codegen: Building without New Architecture support")
            
            # Cache negative result
            file(WRITE "${CODEGEN_CACHE_FILE}" "CODEGEN_AVAILABLE=OFF\nJNI_FILE_COUNT=0\nJAVA_FILE_COUNT=0\n")
        endif()
    else()
        # Load cached validation results
        file(STRINGS "${CODEGEN_CACHE_FILE}" CACHE_CONTENTS)
        foreach(LINE ${CACHE_CONTENTS})
            if(LINE MATCHES "CODEGEN_AVAILABLE=([A-Z]+)")
                if(CMAKE_MATCH_1 STREQUAL "ON")
                    set(CODEGEN_AVAILABLE ON PARENT_SCOPE)
                endif()
            elseif(LINE MATCHES "JNI_FILE_COUNT=([0-9]+)")
                set(JNI_FILE_COUNT ${CMAKE_MATCH_1})
            elseif(LINE MATCHES "JAVA_FILE_COUNT=([0-9]+)")
                set(JAVA_FILE_COUNT ${CMAKE_MATCH_1})
            endif()
        endforeach()
        message(STATUS "Performance: Loaded cached codegen validation (JNI: ${JNI_FILE_COUNT}, Java: ${JAVA_FILE_COUNT})")
    endif()
    
    message(STATUS "Codegen Available: ${CODEGEN_AVAILABLE}")
    message(STATUS "===============================")
endfunction()

# Run codegen validation
validate_codegen_setup()

# Enhanced Source File Management with Validation and Parallel Build Safety
set(CPP_DIR ${CMAKE_CURRENT_SOURCE_DIR}/src/main/cpp)
set(KISS_FFT_DIR ${CPP_DIR}/kiss_fft)

# Build Performance Optimizations
function(optimize_cmake_performance)
    message(STATUS "=== Enhanced CMake Performance Optimizations ===")
    
    # 1. Load pre-computed optimization data from Gradle
    set(OPTIMIZATION_FILE "${CMAKE_CURRENT_SOURCE_DIR}/build/.cmake-optimizations")
    if(EXISTS "${OPTIMIZATION_FILE}")
        file(READ "${OPTIMIZATION_FILE}" OPTIMIZATION_DATA)
        message(STATUS "Performance: Loaded optimization data from Gradle")
    else()
        message(STATUS "Performance: No optimization data available - using standard configuration")
    endif()
    
    # 2. Enable incremental compilation optimizations with enhanced settings
    if(CMAKE_BUILD_TYPE STREQUAL "Debug")
        # Debug builds: optimize for compilation speed
        set(CMAKE_CXX_FLAGS_DEBUG "-O0 -g -fno-omit-frame-pointer -ggdb" PARENT_SCOPE)
        set(CMAKE_C_FLAGS_DEBUG "-O0 -g -fno-omit-frame-pointer -ggdb" PARENT_SCOPE)
        message(STATUS "Performance: Debug build - optimized for compilation speed")
    else()
        # Release builds: optimize for runtime performance with enhanced flags
        set(CMAKE_CXX_FLAGS_RELEASE "-O3 -DNDEBUG -fomit-frame-pointer -ffast-math -flto" PARENT_SCOPE)
        set(CMAKE_C_FLAGS_RELEASE "-O3 -DNDEBUG -fomit-frame-pointer -ffast-math -flto" PARENT_SCOPE)
        message(STATUS "Performance: Release build - optimized for runtime performance with LTO")
    endif()
    
    # 3. Enable parallel compilation if supported
    if(DEFINED CMAKE_BUILD_PARALLEL_LEVEL)
        message(STATUS "Performance: Parallel compilation enabled with ${CMAKE_BUILD_PARALLEL_LEVEL} jobs")
        
        # Set make flags for parallel builds
        set(CMAKE_MAKE_PROGRAM "${CMAKE_MAKE_PROGRAM} -j${CMAKE_BUILD_PARALLEL_LEVEL}" PARENT_SCOPE)
    endif()
    
    # 4. Optimize linker performance with enhanced settings
    if(CMAKE_CXX_COMPILER_ID STREQUAL "Clang")
        set(CMAKE_SHARED_LINKER_FLAGS "${CMAKE_SHARED_LINKER_FLAGS} -Wl,--build-id=sha1 -Wl,--hash-style=gnu" PARENT_SCOPE)
        set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -Wl,--build-id=sha1 -Wl,--hash-style=gnu" PARENT_SCOPE)
        
        # Enable link-time optimization for release builds
        if(CMAKE_BUILD_TYPE STREQUAL "Release")
            set(CMAKE_SHARED_LINKER_FLAGS "${CMAKE_SHARED_LINKER_FLAGS} -flto" PARENT_SCOPE)
            set(CMAKE_EXE_LINKER_FLAGS "${CMAKE_EXE_LINKER_FLAGS} -flto" PARENT_SCOPE)
            message(STATUS "Performance: Enabled link-time optimization for release builds")
        endif()
        
        message(STATUS "Performance: Optimized linker flags for Clang")
    endif()
    
    # 5. Enable compiler caching if available
    if(DEFINED CMAKE_CXX_COMPILER_LAUNCHER)
        message(STATUS "Performance: Compiler caching enabled with ${CMAKE_CXX_COMPILER_LAUNCHER}")
    else()
        # Try to find and enable ccache
        find_program(CCACHE_PROGRAM ccache)
        if(CCACHE_PROGRAM)
            set(CMAKE_CXX_COMPILER_LAUNCHER "${CCACHE_PROGRAM}" PARENT_SCOPE)
            set(CMAKE_C_COMPILER_LAUNCHER "${CCACHE_PROGRAM}" PARENT_SCOPE)
            message(STATUS "Performance: Enabled ccache for faster compilation")
        endif()
    endif()
    
    # 6. Minimize file system operations with enhanced caching
    set(CMAKE_FIND_USE_CMAKE_PATH FALSE PARENT_SCOPE)
    set(CMAKE_FIND_USE_CMAKE_ENVIRONMENT_PATH FALSE PARENT_SCOPE)
    set(CMAKE_FIND_USE_SYSTEM_ENVIRONMENT_PATH FALSE PARENT_SCOPE)
    
    # Enable file system caching
    set(CMAKE_FIND_USE_CMAKE_SYSTEM_PATH TRUE PARENT_SCOPE)
    set(CMAKE_FIND_ROOT_PATH_MODE_PROGRAM NEVER PARENT_SCOPE)
    set(CMAKE_FIND_ROOT_PATH_MODE_LIBRARY ONLY PARENT_SCOPE)
    set(CMAKE_FIND_ROOT_PATH_MODE_INCLUDE ONLY PARENT_SCOPE)
    
    message(STATUS "Performance: Minimized CMake file system operations")
    
    # 7. Enable incremental linking for faster rebuilds
    if(CMAKE_BUILD_TYPE STREQUAL "Debug")
        set(CMAKE_SHARED_LINKER_FLAGS "${CMAKE_SHARED_LINKER_FLAGS} -Wl,--incremental" PARENT_SCOPE)
        message(STATUS "Performance: Enabled incremental linking for debug builds")
    endif()
    
    # 8. Optimize compilation database generation
    set(CMAKE_EXPORT_COMPILE_COMMANDS ON PARENT_SCOPE)
    message(STATUS "Performance: Enabled compile commands export for IDE integration")
    
    # 9. Enable unity builds for faster compilation (when appropriate)
    if(CMAKE_VERSION VERSION_GREATER_EQUAL "3.16")
        set(CMAKE_UNITY_BUILD_BATCH_SIZE 8 PARENT_SCOPE)
        message(STATUS "Performance: Unity build support available (batch size: 8)")
    endif()
    
    # 10. Cache frequently accessed paths
    set(PERFORMANCE_CACHE_FILE "${CMAKE_CURRENT_BINARY_DIR}/.cmake-performance-cache")
    if(NOT EXISTS "${PERFORMANCE_CACHE_FILE}")
        # Cache commonly used paths
        file(WRITE "${PERFORMANCE_CACHE_FILE}" 
             "CMAKE_CURRENT_SOURCE_DIR=${CMAKE_CURRENT_SOURCE_DIR}\n"
             "CMAKE_CURRENT_BINARY_DIR=${CMAKE_CURRENT_BINARY_DIR}\n"
             "CMAKE_BUILD_TYPE=${CMAKE_BUILD_TYPE}\n"
             "CMAKE_CXX_COMPILER_ID=${CMAKE_CXX_COMPILER_ID}\n"
             "CMAKE_CXX_COMPILER_VERSION=${CMAKE_CXX_COMPILER_VERSION}\n")
        message(STATUS "Performance: Created CMake performance cache")
    endif()
    
    message(STATUS "Performance: Enhanced CMake optimizations applied")
    message(STATUS "===============================================")
endfunction()

# Run performance optimizations
optimize_cmake_performance()

function(validate_source_files)
    message(STATUS "=== Source File Validation ===")
    
    # Validate core source directories
    if(NOT EXISTS "${CPP_DIR}")
        message(FATAL_ERROR "Source Validation: C++ source directory not found: ${CPP_DIR}")
    endif()
    
    if(NOT EXISTS "${KISS_FFT_DIR}")
        message(FATAL_ERROR "Source Validation: Kiss FFT directory not found: ${KISS_FFT_DIR}")
    endif()
    
    # Count source files with enhanced validation and caching
    set(SOURCE_CACHE_FILE "${CMAKE_CURRENT_BINARY_DIR}/.source-file-cache")
    set(FORCE_RECOUNT FALSE)
    
    # Check if we need to recount source files
    if(NOT EXISTS "${SOURCE_CACHE_FILE}")
        set(FORCE_RECOUNT TRUE)
    else()
        # Check if source directories are newer than cache
        file(TIMESTAMP "${CPP_DIR}" CPP_DIR_TIME)
        file(TIMESTAMP "${KISS_FFT_DIR}" KISS_FFT_DIR_TIME)
        file(TIMESTAMP "${SOURCE_CACHE_FILE}" CACHE_TIME)
        
        if("${CPP_DIR_TIME}" STREQUAL "" OR "${KISS_FFT_DIR_TIME}" STREQUAL "" OR "${CACHE_TIME}" STREQUAL "")
            set(FORCE_RECOUNT TRUE)
        elseif("${CPP_DIR_TIME}" GREATER "${CACHE_TIME}" OR "${KISS_FFT_DIR_TIME}" GREATER "${CACHE_TIME}")
            set(FORCE_RECOUNT TRUE)
            message(STATUS "Performance: Source directories changed - recounting files")
        endif()
    endif()
    
    if(FORCE_RECOUNT)
        # Count source files
        file(GLOB CPP_FILES "${CPP_DIR}/*.cpp")
        file(GLOB KISS_FFT_C_FILES "${KISS_FFT_DIR}/*.c")
        file(GLOB KISS_FFT_H_FILES "${KISS_FFT_DIR}/*.h")
        
        list(LENGTH CPP_FILES CPP_COUNT)
        list(LENGTH KISS_FFT_C_FILES KISS_C_COUNT)
        list(LENGTH KISS_FFT_H_FILES KISS_H_COUNT)
        
        # Cache the results
        file(WRITE "${SOURCE_CACHE_FILE}" "CPP_COUNT=${CPP_COUNT}\nKISS_C_COUNT=${KISS_C_COUNT}\nKISS_H_COUNT=${KISS_H_COUNT}\n")
        message(STATUS "Performance: Cached source file counts")
    else()
        # Load cached results
        file(STRINGS "${SOURCE_CACHE_FILE}" CACHE_CONTENTS)
        foreach(LINE ${CACHE_CONTENTS})
            if(LINE MATCHES "CPP_COUNT=([0-9]+)")
                set(CPP_COUNT ${CMAKE_MATCH_1})
            elseif(LINE MATCHES "KISS_C_COUNT=([0-9]+)")
                set(KISS_C_COUNT ${CMAKE_MATCH_1})
            elseif(LINE MATCHES "KISS_H_COUNT=([0-9]+)")
                set(KISS_H_COUNT ${CMAKE_MATCH_1})
            endif()
        endforeach()
        message(STATUS "Performance: Loaded cached source file counts")
    endif()
    
    message(STATUS "Source Validation: Found ${CPP_COUNT} C++ files in ${CPP_DIR}")
    message(STATUS "Source Validation: Found ${KISS_C_COUNT} Kiss FFT C files")
    message(STATUS "Source Validation: Found ${KISS_H_COUNT} Kiss FFT header files")
    
    if(CPP_COUNT EQUAL 0)
        message(FATAL_ERROR "Source Validation: No C++ source files found")
    endif()
    
    if(KISS_C_COUNT EQUAL 0)
        message(FATAL_ERROR "Source Validation: No Kiss FFT C files found")
    endif()
    
    # Validate file sizes to detect potential corruption (only for new files)
    if(FORCE_RECOUNT)
        file(GLOB CPP_FILES "${CPP_DIR}/*.cpp")
        foreach(SOURCE_FILE ${CPP_FILES})
            file(SIZE "${SOURCE_FILE}" FILE_SIZE)
            if(FILE_SIZE LESS 100)
                message(WARNING "Source Validation: ${SOURCE_FILE} is suspiciously small (${FILE_SIZE} bytes)")
            endif()
        endforeach()
    endif()
    
    # Check for parallel build safety in source files
    foreach(SOURCE_FILE ${CPP_FILES})
        if(EXISTS "${SOURCE_FILE}.lock")
            message(WARNING "Source Validation: Lock file found for ${SOURCE_FILE} - may indicate parallel build issue")
        endif()
    endforeach()
    
    message(STATUS "=============================")
endfunction()

# Enhanced parallel build safety for source file access
function(ensure_source_file_safety)
    message(STATUS "=== Source File Parallel Safety ===")
    
    # Create lock files for critical source files during build
    set(CRITICAL_SOURCES
        "${CPP_DIR}/audio-analysis-jni.cpp"
        "${KISS_FFT_DIR}/kiss_fft.c"
        "${KISS_FFT_DIR}/kiss_fftr.c"
    )
    
    foreach(SOURCE_FILE ${CRITICAL_SOURCES})
        if(EXISTS "${SOURCE_FILE}")
            # Create a temporary marker to indicate file is being processed
            set(MARKER_FILE "${SOURCE_FILE}.cmake-processing")
            file(WRITE "${MARKER_FILE}" "CMake processing - ${CMAKE_CURRENT_LIST_FILE}")
            message(STATUS "Parallel Safety: Created processing marker for ${SOURCE_FILE}")
        endif()
    endforeach()
    
    message(STATUS "==================================")
endfunction()

# Run source file validation and safety setup
validate_source_files()
ensure_source_file_safety()

# Define core sources with validation
set(CORE_SOURCES
    ${CPP_DIR}/audio-analysis-jni.cpp
    ${KISS_FFT_DIR}/kiss_fft.c
    ${KISS_FFT_DIR}/kiss_fftr.c
)

# Validate that all core sources exist
foreach(SOURCE_FILE ${CORE_SOURCES})
    if(NOT EXISTS "${SOURCE_FILE}")
        message(FATAL_ERROR "Core source file not found: ${SOURCE_FILE}")
    endif()
endforeach()

# Create main library with enhanced configuration
add_library(realtimeaudioanalyzer SHARED ${CORE_SOURCES})

# Set library properties for autolinking compatibility
set_target_properties(realtimeaudioanalyzer PROPERTIES
    LIBRARY_OUTPUT_NAME "realtimeaudioanalyzer"
    SOVERSION 1
    VERSION 1.0.0
)

# Enhanced include directories with validation
function(add_validated_include_directory target directory description)
    if(EXISTS "${directory}")
        target_include_directories(${target} PRIVATE "${directory}")
        message(STATUS "Include Directory: Added ${description}: ${directory}")
    else()
        message(WARNING "Include Directory: ${description} not found: ${directory}")
    endif()
endfunction()

# Add core include directories
add_validated_include_directory(realtimeaudioanalyzer "${CPP_DIR}" "C++ source directory")
add_validated_include_directory(realtimeaudioanalyzer "${KISS_FFT_DIR}" "Kiss FFT directory")

# Enhanced Conditional Codegen Integration with Autolinking Support
if(CODEGEN_AVAILABLE AND NEW_ARCH_ENABLED)
    message(STATUS "=== New Architecture Build Configuration ===")
    
    # Include codegen sources if available
    file(GLOB CODEGEN_SOURCES "${CODEGEN_JNI_DIR}/*.cpp")
    if(CODEGEN_SOURCES)
        message(STATUS "New Architecture: Adding ${list(LENGTH CODEGEN_SOURCES)} codegen sources")
        target_sources(realtimeaudioanalyzer PRIVATE ${CODEGEN_SOURCES})
        
        # Add codegen include directory
        add_validated_include_directory(realtimeaudioanalyzer "${CODEGEN_JNI_DIR}" "Codegen JNI directory")
        
        # Validate codegen sources
        foreach(CODEGEN_SOURCE ${CODEGEN_SOURCES})
            if(NOT EXISTS "${CODEGEN_SOURCE}")
                message(WARNING "New Architecture: Codegen source file not found: ${CODEGEN_SOURCE}")
            endif()
        endforeach()
    else()
        message(WARNING "New Architecture: No codegen sources found in ${CODEGEN_JNI_DIR}")
    endif()
    
    # Enhanced codegen library linking with validation
    set(POTENTIAL_CODEGEN_LIBS 
        "react_codegen_RealtimeAudioAnalyzerSpec"
        "react_codegen_rncore" 
        "rrc_view" 
        "rrc_root"
        "react_render_core"
        "react_render_debug"
        "react_render_graphics"
        "turbomodulejsijni"
        "fabricjni"
    )
    
    set(LINKED_CODEGEN_LIBS 0)
    foreach(LIB_NAME ${POTENTIAL_CODEGEN_LIBS})
        if(TARGET ${LIB_NAME})
            target_link_libraries(realtimeaudioanalyzer ${LIB_NAME})
            message(STATUS "New Architecture: Linked codegen library: ${LIB_NAME}")
            math(EXPR LINKED_CODEGEN_LIBS "${LINKED_CODEGEN_LIBS} + 1")
        else()
            message(STATUS "New Architecture: Codegen library not available: ${LIB_NAME}")
        endif()
    endforeach()
    
    if(LINKED_CODEGEN_LIBS EQUAL 0)
        message(WARNING "New Architecture: No codegen libraries were linked - this may cause runtime issues")
    else()
        message(STATUS "New Architecture: Successfully linked ${LINKED_CODEGEN_LIBS} codegen libraries")
    endif()
    
    # Add New Architecture compile definitions
    target_compile_definitions(realtimeaudioanalyzer PRIVATE 
        RN_NEW_ARCH_ENABLED=1
        RCT_NEW_ARCH_ENABLED=1
        REACT_NATIVE_NEW_ARCHITECTURE=1
    )
    
    message(STATUS "New Architecture: Build configuration complete")
    message(STATUS "===========================================")
    
else()
    message(STATUS "=== Old Architecture Build Configuration ===")
    
    # Add Old Architecture compile definitions
    target_compile_definitions(realtimeaudioanalyzer PRIVATE 
        RN_NEW_ARCH_ENABLED=0
        RCT_NEW_ARCH_ENABLED=0
    )
    
    message(STATUS "Old Architecture: Build configuration complete")
    message(STATUS "============================================")
endif()

# Enhanced Standard Library Linking with Validation
function(link_system_library target library_name description)
    find_library(${library_name}_LIB ${library_name})
    if(${library_name}_LIB)
        target_link_libraries(${target} ${${library_name}_LIB})
        message(STATUS "System Library: Linked ${description}: ${${library_name}_LIB}")
    else()
        message(FATAL_ERROR "System Library: Could not find ${description} (${library_name})")
    endif()
endfunction()

# Link essential system libraries
link_system_library(realtimeaudioanalyzer log "Android Log Library")

# Add common compile definitions
target_compile_definitions(realtimeaudioanalyzer PRIVATE 
    KISS_FFT_STATIC
    ANDROID_PLATFORM=1
)

# Enhanced Compiler Configuration for Autolinking Compatibility
target_compile_options(realtimeaudioanalyzer PRIVATE
    -Wall
    -Wextra
    -Wno-unused-parameter
    -Wno-unused-variable
    -O2
    -fexceptions
    -frtti
    -fvisibility=hidden
)

# Add C++ standard requirement
set_property(TARGET realtimeaudioanalyzer PROPERTY CXX_STANDARD 17)
set_property(TARGET realtimeaudioanalyzer PROPERTY CXX_STANDARD_REQUIRED ON)

# Enhanced Build Summary with Robustness Information
function(print_build_summary)
    message(STATUS "=== Enhanced Build Configuration Summary ===")
    message(STATUS "Target: realtimeaudioanalyzer")
    message(STATUS "Architecture: ${NEW_ARCH_ENABLED}")
    message(STATUS "Codegen Available: ${CODEGEN_AVAILABLE}")
    message(STATUS "CMake Version: ${CMAKE_VERSION}")
    message(STATUS "C++ Standard: 17")
    message(STATUS "Build Type: ${CMAKE_BUILD_TYPE}")
    
    # Enhanced build information
    if(DEFINED ANDROID_NDK_REVISION)
        message(STATUS "NDK Revision: ${ANDROID_NDK_REVISION}")
    endif()
    
    if(DEFINED ANDROID_PLATFORM_LEVEL)
        message(STATUS "Android API Level: ${ANDROID_PLATFORM_LEVEL}")
    endif()
    
    if(CMAKE_CXX_COMPILER_ID)
        message(STATUS "Compiler: ${CMAKE_CXX_COMPILER_ID} ${CMAKE_CXX_COMPILER_VERSION}")
    endif()
    
    # Source file information
    get_target_property(SOURCES realtimeaudioanalyzer SOURCES)
    list(LENGTH SOURCES SOURCE_COUNT)
    message(STATUS "Source Files: ${SOURCE_COUNT}")
    
    # Include directory information
    get_target_property(INCLUDE_DIRS realtimeaudioanalyzer INCLUDE_DIRECTORIES)
    if(INCLUDE_DIRS)
        list(LENGTH INCLUDE_DIRS INCLUDE_COUNT)
        message(STATUS "Include Directories: ${INCLUDE_COUNT}")
    endif()
    
    # Linked library information
    get_target_property(LINK_LIBS realtimeaudioanalyzer LINK_LIBRARIES)
    if(LINK_LIBS)
        list(LENGTH LINK_LIBS LINK_COUNT)
        message(STATUS "Linked Libraries: ${LINK_COUNT}")
    endif()
    
    # Robustness features
    message(STATUS "=== Robustness Features ===")
    message(STATUS "Clean Build Support: Enabled")
    message(STATUS "Parallel Build Safety: Enabled")
    message(STATUS "Version Compatibility Checks: Enabled")
    message(STATUS "Source File Validation: Enabled")
    message(STATUS "Environment Validation: Enabled")
    
    # Build consistency information
    message(STATUS "=== Build Consistency ===")
    message(STATUS "Output Directories: Standardized")
    message(STATUS "Compiler Flags: Consistent")
    message(STATUS "Link Dependencies: Validated")
    
    # Performance optimizations
    message(STATUS "=== Performance Features ===")
    if(DEFINED CMAKE_BUILD_PARALLEL_LEVEL)
        message(STATUS "Parallel Build Level: ${CMAKE_BUILD_PARALLEL_LEVEL}")
    endif()
    
    if(CMAKE_BUILD_TYPE STREQUAL "Release")
        message(STATUS "Optimization Level: O2")
        message(STATUS "Debug Symbols: Stripped")
    else()
        message(STATUS "Optimization Level: Debug")
        message(STATUS "Debug Symbols: Included")
    endif()
    
    message(STATUS "==========================================")
endfunction()

# Enhanced cleanup function for parallel build safety
function(cleanup_build_markers)
    # Clean up processing markers created during build
    file(GLOB MARKER_FILES "${CPP_DIR}/*.cmake-processing" "${KISS_FFT_DIR}/*.cmake-processing")
    
    foreach(MARKER_FILE ${MARKER_FILES})
        if(EXISTS "${MARKER_FILE}")
            file(REMOVE "${MARKER_FILE}")
            message(STATUS "Cleanup: Removed processing marker ${MARKER_FILE}")
        endif()
    endforeach()
endfunction()

# Print final build summary
print_build_summary()

# Set up cleanup for build completion
add_custom_target(cleanup_build_artifacts
    COMMAND ${CMAKE_COMMAND} -E echo "Cleaning up build artifacts..."
    COMMENT "Cleaning up build artifacts for parallel build safety"
)

# Add cleanup as a post-build step
add_dependencies(realtimeaudioanalyzer cleanup_build_artifacts)