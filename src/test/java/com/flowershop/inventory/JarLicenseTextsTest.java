package com.flowershop.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.File;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.jar.JarFile;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.xpath.XPathFactory;
import javax.xml.xpath.XPathNodes;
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

    // Frontend packages that only the Angular build uses, so the pages hold none of their code.
    private static final Set<String> BUILD_ONLY = Set.of("@angular/compiler");

    private static final Pattern LICENSE_FILE = Pattern.compile("(?i)(.*/)?licen[cs]e([-.][^/]*)?(?<!\\.class)");
    private static final Pattern LIBRARY_ROW =
            Pattern.compile("(?m)^\\| `([^`]+)` \\| [^|]+ \\| \\[[^]]+]\\(([^)]+)\\) \\| <https://[^>]+> \\|\\r?$");

    @Test
    void buildFileNamesTheProjectLicense() throws Exception {
        var factory = DocumentBuilderFactory.newDefaultNSInstance();
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
        factory.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
        var pom = factory.newDocumentBuilder().parse(new File("pom.xml"));

        var xpath = XPathFactory.newDefaultInstance().newXPath();
        var licenses = xpath.evaluateExpression(
                "/*[local-name()='project']/*[local-name()='licenses']/*[local-name()='license']",
                pom, XPathNodes.class);
        var names = new ArrayList<String>();
        for (var license : licenses) {
            names.add(xpath.evaluate("*[local-name()='name']", license));
        }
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
        assumeAngularBuildIsPackaged();
        assertThat(packaged("3rdpartylicenses.txt"))
                .as("Angular's license list; if target/ is older than this rule, run `mvn verify` once without skip.frontend")
                .contains("Package: @angular/core", "Package: rxjs");
    }

    // Angular's list names the JavaScript packages but not the styles, so a package such as Bootstrap has to be listed here.
    @Test
    void everyFrontendPackageHasALicenseText() throws IOException {
        assumeAngularBuildIsPackaged();
        var angularList = packaged("3rdpartylicenses.txt").lines().toList();
        var listed = listedLibraries();
        var dependencies = Pattern.compile("\"dependencies\"\\s*:\\s*\\{([^}]*)}")
                .matcher(Files.readString(Path.of("frontend/package.json")));
        assertThat(dependencies.find()).as("dependencies in frontend/package.json").isTrue();
        var packages = Pattern.compile("\"([^\"]+)\"\\s*:").matcher(dependencies.group(1)).results().map(m -> m.group(1)).toList();
        assertThat(packages).as("the packages were read").contains("@angular/core");
        assertThat(packages)
                .as("frontend packages without a license text: add them to src/main/resources/%sLIBRARIES.md", FOLDER)
                .filteredOn(name -> !BUILD_ONLY.contains(name)
                        && !angularList.contains("Package: " + name)
                        && !listed.contains(name))
                .isEmpty();
    }

    @Test
    void everyPackagedLibraryHasALicenseText() throws IOException {
        var listed = listedLibraries();
        var jars = new ArrayList<String>();
        var missing = new ArrayList<String>();
        for (var entry : System.getProperty("java.class.path").split(Pattern.quote(File.pathSeparator), -1)) {
            if (!entry.endsWith(".jar")) {
                continue;
            }
            var library = new File(entry).getName().replaceFirst("-\\d.*$", "");
            jars.add(library);
            if (!TEST_ONLY.contains(library) && !carriesLicenseText(entry) && !listed.contains(library)) {
                missing.add(library);
            }
        }
        assertThat(jars).as("the class path was read").contains("spring-core", "sqlite-jdbc");
        assertThat(missing)
                .as("libraries without a license text: add them to src/main/resources/%sLIBRARIES.md", FOLDER)
                .isEmpty();
    }

    private static void assumeAngularBuildIsPackaged() {
        Assumptions.assumeTrue(
                new ClassPathResource("static/index.html").exists(), "a backend-only build packages no Angular build");
    }

    private static boolean carriesLicenseText(String jar) throws IOException {
        try (var file = new JarFile(jar)) {
            return file.stream().anyMatch(entry -> LICENSE_FILE.matcher(entry.getName()).matches());
        }
    }

    // The libraries named in LIBRARIES.md whose license text is packaged too.
    private static Set<String> listedLibraries() {
        return LIBRARY_ROW.matcher(packaged("LIBRARIES.md")).results()
                .filter(row -> !packaged(row.group(2)).isBlank())
                .map(row -> row.group(1))
                .collect(Collectors.toSet());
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
