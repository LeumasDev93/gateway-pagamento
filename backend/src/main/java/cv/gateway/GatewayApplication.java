package cv.gateway;

import cv.gateway.painel.CriarGestor;
import java.util.Arrays;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class GatewayApplication {
    public static void main(String[] args) {
        if (args.length > 0 && args[0].equals("criar-gestor"))
            System.exit(CriarGestor.run(System.getProperty("DATABASE_URL", System.getenv("DATABASE_URL")), Arrays.copyOfRange(args, 1, args.length)));
        SpringApplication.run(GatewayApplication.class, args);
    }
}
