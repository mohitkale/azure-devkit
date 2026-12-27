# Example: a Java blob trigger

File `host.json` (same as Node).

File `pom.xml` (excerpt showing the Functions plugin):

```xml
<build>
  <plugins>
    <plugin>
      <groupId>com.microsoft.azure</groupId>
      <artifactId>azure-functions-maven-plugin</artifactId>
      <version>1.42.0</version>
      <configuration>
        <appName>${functionAppName}</appName>
        <resourceGroup>${resourceGroup}</resourceGroup>
        <region>westeurope</region>
        <runtime>
          <os>linux</os>
          <javaVersion>21</javaVersion>
        </runtime>
      </configuration>
    </plugin>
  </plugins>
</build>
```

File `src/main/java/com/contoso/ThumbnailMaker.java`:

```java
package com.contoso;

import com.microsoft.azure.functions.ExecutionContext;
import com.microsoft.azure.functions.annotation.BlobTrigger;
import com.microsoft.azure.functions.annotation.FunctionName;

public class ThumbnailMaker {
    @FunctionName("ThumbnailMaker")
    public void run(
            @BlobTrigger(
                name = "content",
                path = "uploads/{name}",
                dataType = "binary",
                connection = "STORAGE_CONNECTION"
            ) byte[] content,
            String name,
            ExecutionContext context) {
        context.getLogger().info("Blob received: " + name + " (" + content.length + " bytes)");
    }
}
```

Build and run:

```bash
mvn clean package
mvn azure-functions:run
```
