package com.flowershop.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.File;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.jar.JarFile;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

// Whoever gets the executable JAR must get the license texts with it. Tests run before the JAR exists, so these read what
// goes into it: the packaged classes folder and the libraries on the class path.
class JarLicenseTextsTest {

    private static final String FOLDER = "META-INF/licenses/";

    // Libraries on the test class path that carry no license text and are not packaged: they come only with `test` scope.
    private static final Set<String> TEST_ONLY = Set.of(
            "accessors-smart", "android-json", "asm", "assertj-core", "awaitility", "json-path", "json-smart",
            "jsonassert", "org.jacoco.agent", "xmlunit-core");

    private static final Pattern LICENSE_FILE = Pattern.compile("(?i)(.*/)?licen[cs]e([-.][^/]*)?(?<!\\.class)");
    private static final Pattern LIBRARY_ROW =
            Pattern.compile("(?m)^\\| `([^`]+)` \\| [^|]+ \\| \\[[^]]+]\\(([^)]+)\\) \\| <https://[^>]+> \\|\\r?$");

    @Test
    void buildFileNamesTheProjectLicense() throws IOException {
        var pom = Files.readString(Path.of("pom.xml"));
        var names = Pattern.compile("<license>\\s*<name>([^<]*)</name>").matcher(pom).results().map(m -> m.group(1));
        assertThat(names).as("licenses in pom.xml; without one Maven inherits Spring Boot's").containsExactly("MIT License");
    }

    @Test
    void projectLicenseAndNoticesArePackaged() throws IOException {
        for (var name : List.of("LICENSE", "THIRD_PARTY_NOTICES.md")) {
            assertThat(packaged(name)).as(name).isEqualTo(Files.readString(Path.of(name)));
        }
    }

    @Test
    void angularBuildIsPackagedWithItsLicenseList() throws IOException {
        Assumptions.assumeTrue(
                new ClassPathResource("static/index.html").exists(), "a backend-only build packages no Angular build");
        assertThat(packaged("3rdpartylicenses.txt"))
                .as("Angular's license list; if target/ is older than this rule, run `mvn verify` once without skip.frontend")
                .contains("Package: @angular/core", "Package: rxjs");
    }

    @Test
    void everyPackagedLibraryHasALicenseText() throws IOException {
        var listed = listedLibraries();
        var jars = new ArrayList<String>();
        var missing = new ArrayList<String>();
        for (var entry : System.getProperty("java.class.path").split(Pattern.quote(File.pathSeparator))) {
            if (!entry.endsWith(".jar")) {
                continue;
            }
            var library = new File(entry).getName().replaceFirst("-\\d.*$", "");
            jars.add(library);
            if (!TEST_ONLY.contains(library) && !carriesLicenseText(entry) && !listed.containsKey(library)) {
                missing.add(library);
            }
        }
        assertThat(jars).as("the class path was read").contains("spring-core", "sqlite-jdbc");
        assertThat(missing)
                .as("libraries without a license text: add them to src/main/resources/%sLIBRARIES.md", FOLDER)
                .isEmpty();
        for (var text : Set.copyOf(listed.values())) {
            assertThat(packaged(text)).as(text).contains("1. Definitions");
        }
    }

    private static boolean carriesLicenseText(String jar) throws IOException {
        try (var file = new JarFile(jar)) {
            return file.stream().anyMatch(entry -> LICENSE_FILE.matcher(entry.getName()).matches());
        }
    }

    // Library -> the file with its license text, from the table in LIBRARIES.md.
    private static Map<String, String> listedLibraries() {
        var listed = new HashMap<String, String>();
        LIBRARY_ROW.matcher(packaged("LIBRARIES.md")).results().forEach(row -> listed.put(row.group(1), row.group(2)));
        return listed;
    }

    // A packaged license file, or "" so that a missing one fails the assertion that names it.
    private static String packaged(String name) {
        var resource = new ClassPathResource(FOLDER + name);
        try {
            return resource.exists() ? resource.getContentAsString(StandardCharsets.UTF_8) : "";
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
