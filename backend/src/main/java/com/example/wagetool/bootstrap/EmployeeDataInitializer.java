package com.example.wagetool.bootstrap;

import com.example.wagetool.model.Employee;
import com.example.wagetool.repository.EmployeeRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class EmployeeDataInitializer {

    @Bean
    CommandLineRunner seedEmployees(EmployeeRepository employeeRepository) {
        return args -> {
            if (employeeRepository.count() > 0) {
                return;
            }

            List<Employee> employees = List.of(
                    new Employee("Flor Velasquez Santos", 0.0),
                    new Employee("Francisca Menjivar Cornejo", 0.0),
                    new Employee("Ingrid Azucena Aguilar Perez", 0.0),
                    new Employee("Yessely Avelhuno Gonzales", 0.0),
                    new Employee("Yasmin Galdamez Sacarias", 0.0),
                    new Employee("Marian Velasquez Garcia", 0.0),
                    new Employee("Reyns Beatriz Morales Sanches", 0.0),
                    new Employee("Giovinda Aguilar Lopez", 0.0),
                    new Employee("Mirva Galeno", 0.0),
                    new Employee("Paola Burgos", 0.0),
                    new Employee("Mariela Delcarmen Calderon", 0.0));

            employees.forEach(employeeRepository::save);
        };
    }
}
